import os
import tempfile
import unittest

# Photos must never be written into the repo during tests: point the upload
# root at a temp directory before the app module is imported.
os.environ.setdefault("UPLOADS_DIR", tempfile.mkdtemp(prefix="cash-test-uploads-"))

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import main
from api.deps import get_current_user
from core.security import hash_password
from db.base_class import Base
from db.models import ROLE_ADMIN, ROLE_MANAGER, ROLE_STAFF, CashCategory, User
from db.session import get_db

PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"fake-image-data" * 10


class CashCollectionTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(self.engine)
        self.db = sessionmaker(bind=self.engine)()

        self.users = {}
        for login_id, role in (("staff1", ROLE_STAFF), ("staff2", ROLE_STAFF),
                               ("manager1", ROLE_MANAGER), ("manager2", ROLE_MANAGER),
                               ("admin1", ROLE_ADMIN)):
            user = User(login_id=login_id, name=login_id.title(),
                        password_hash=hash_password("Secret@123"), role=role)
            self.db.add(user)
            self.users[login_id] = user
        self.category = CashCategory(name="Room Bill")
        self.db.add(self.category)
        self.db.commit()

        self.current_user = self.users["staff1"]
        main.app.dependency_overrides[get_db] = lambda: self.db
        main.app.dependency_overrides[get_current_user] = lambda: self.current_user
        self.client = TestClient(main.app)

    def tearDown(self):
        main.app.dependency_overrides.clear()
        self.db.close()
        self.engine.dispose()

    # ------------------------------------------------------------- helpers

    def login(self, login_id, password="Secret@123"):
        return self.client.post("/api/auth/login", json={"login_id": login_id, "password": password})

    def create_collection(self, amount="150.50", category_id=None, with_photo=True, user=None):
        previous = self.current_user
        if user:
            self.current_user = self.users[user]
        try:
            data = {"amount": amount, "category_id": str(category_id or self.category.id), "note": "evening pickup"}
            files = {"photo": ("cash.png", PNG_BYTES, "image/png")} if with_photo else {}
            return self.client.post("/api/collections", data=data, files=files)
        finally:
            self.current_user = previous

    # ---------------------------------------------------------------- auth

    def test_login_returns_token_and_user(self):
        response = self.login("staff1")
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertTrue(body["access_token"])
        self.assertEqual(body["user"]["role"], ROLE_STAFF)

    def test_login_rejects_wrong_password(self):
        self.assertEqual(self.login("staff1", "wrong").status_code, 401)
        self.assertEqual(self.login("nobody").status_code, 401)

    # --------------------------------------------------------- collections

    def test_staff_creates_pending_collection_with_photo(self):
        response = self.create_collection()
        self.assertEqual(response.status_code, 201)
        body = response.json()
        self.assertEqual(body["status"], "PENDING")
        self.assertEqual(body["amount"], 150.5)
        self.assertEqual(body["category"]["name"], "Room Bill")
        self.assertEqual(body["staff"]["login_id"], "staff1")
        self.assertTrue(body["photo_url"].endswith("/photo"))

    def test_photo_is_required(self):
        self.assertEqual(self.create_collection(with_photo=False).status_code, 422)

    def test_amount_must_be_positive(self):
        self.assertEqual(self.create_collection(amount="0").status_code, 422)
        self.assertEqual(self.create_collection(amount="-5").status_code, 422)

    def test_staff_sees_only_own_collections(self):
        self.create_collection()
        self.create_collection(user="staff2")
        page = self.client.get("/api/collections/mine").json()
        self.assertEqual(page["total"], 1)
        self.assertEqual(page["items"][0]["staff"]["login_id"], "staff1")

    def test_staff_cannot_list_all_or_approve(self):
        created = self.create_collection().json()
        self.assertEqual(self.client.get("/api/collections").status_code, 403)
        self.assertEqual(
            self.client.post(f"/api/collections/{created['id']}/approve").status_code, 403
        )

    def test_staff_cannot_view_stats(self):
        self.assertEqual(self.client.get("/api/stats").status_code, 403)

    # ----------------------------------------------------------- approval

    def test_manager_approves_pending_collection(self):
        created = self.create_collection().json()
        self.current_user = self.users["manager1"]
        response = self.client.post(f"/api/collections/{created['id']}/approve")
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["status"], "APPROVED")
        self.assertEqual(body["decided_by"]["login_id"], "manager1")
        self.assertIsNotNone(body["decided_at"])

    def test_manager_rejects_with_remark(self):
        created = self.create_collection().json()
        self.current_user = self.users["manager1"]
        response = self.client.post(
            f"/api/collections/{created['id']}/reject", json={"remark": "Photo is blurry"}
        )
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["status"], "REJECTED")
        self.assertEqual(body["remark"], "Photo is blurry")

    def test_reject_requires_remark(self):
        created = self.create_collection().json()
        self.current_user = self.users["manager1"]
        self.assertEqual(
            self.client.post(f"/api/collections/{created['id']}/reject", json={"remark": ""}).status_code,
            422,
        )

    def test_cannot_decide_twice(self):
        created = self.create_collection().json()
        self.current_user = self.users["manager1"]
        self.client.post(f"/api/collections/{created['id']}/approve")
        self.assertEqual(
            self.client.post(f"/api/collections/{created['id']}/approve").status_code, 409
        )

    def test_manager_cannot_approve_own_collection(self):
        self.current_user = self.users["manager1"]
        created = self.create_collection().json()
        self.assertEqual(
            self.client.post(f"/api/collections/{created['id']}/approve").status_code, 403
        )

    # -------------------------------------------------------------- photo

    def test_photo_served_to_owner_and_manager_not_other_staff(self):
        created = self.create_collection().json()
        photo_url = created["photo_url"]

        as_owner = self.client.get(photo_url)
        self.assertEqual(as_owner.status_code, 200)
        self.assertEqual(as_owner.headers["content-type"], "image/png")
        self.assertEqual(as_owner.content, PNG_BYTES)

        self.current_user = self.users["manager1"]
        self.assertEqual(self.client.get(photo_url).status_code, 200)

        self.current_user = self.users["staff2"]
        self.assertEqual(self.client.get(photo_url).status_code, 403)

    # --------------------------------------------------------- categories

    def test_admin_creates_category_staff_cannot(self):
        self.assertEqual(
            self.client.post("/api/categories", json={"name": "Security"}).status_code, 403
        )
        self.current_user = self.users["admin1"]
        created = self.client.post("/api/categories", json={"name": "Security"})
        self.assertEqual(created.status_code, 201)
        self.assertEqual(
            self.client.post("/api/categories", json={"name": "Security"}).status_code, 409
        )

    # ------------------------------------------------------- approval rules

    def test_admin_collection_is_auto_approved(self):
        created = self.create_collection(user="admin1")
        self.assertEqual(created.status_code, 201)
        body = created.json()
        self.assertEqual(body["status"], "APPROVED")
        self.assertEqual(body["decided_by"]["login_id"], "admin1")
        self.assertIsNotNone(body["decided_at"])
        self.assertEqual(body["staff"]["login_id"], "admin1")

    def test_manager_collection_requires_admin_approval(self):
        self.current_user = self.users["manager1"]
        created = self.create_collection().json()
        self.assertEqual(created["status"], "PENDING")

        # Another manager can neither approve nor reject it.
        self.current_user = self.users["manager2"]
        self.assertEqual(
            self.client.post(f"/api/collections/{created['id']}/approve").status_code, 403
        )
        self.assertEqual(
            self.client.post(
                f"/api/collections/{created['id']}/reject", json={"remark": "no proof"}
            ).status_code,
            403,
        )

        # Admin can.
        self.current_user = self.users["admin1"]
        response = self.client.post(f"/api/collections/{created['id']}/approve")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "APPROVED")
        self.assertEqual(response.json()["decided_by"]["login_id"], "admin1")

    # ------------------------------------------------------- staff management

    def test_manager_creates_staff_account_only(self):
        self.current_user = self.users["manager1"]
        staff = self.client.post(
            "/api/users",
            json={"login_id": "ramesh", "name": "Ramesh", "password": "Pass@123", "role": "STAFF"},
        )
        self.assertEqual(staff.status_code, 201)
        self.assertEqual(staff.json()["role"], ROLE_STAFF)
        # the new collector can sign in
        self.assertEqual(self.login("ramesh", "Pass@123").status_code, 200)

        manager = self.client.post(
            "/api/users",
            json={"login_id": "newmgr", "name": "New Manager", "password": "Pass@123", "role": "MANAGER"},
        )
        self.assertEqual(manager.status_code, 403)

    def test_admin_creates_manager_and_staff(self):
        self.current_user = self.users["admin1"]
        manager = self.client.post(
            "/api/users",
            json={"login_id": "mgr3", "name": "Manager Three", "password": "Pass@123", "role": "MANAGER"},
        )
        self.assertEqual(manager.status_code, 201)
        self.assertEqual(manager.json()["role"], ROLE_MANAGER)
        staff = self.client.post(
            "/api/users",
            json={"login_id": "staff9", "name": "Staff Nine", "password": "Pass@123", "role": "STAFF"},
        )
        self.assertEqual(staff.status_code, 201)
        duplicate = self.client.post(
            "/api/users",
            json={"login_id": "mgr3", "name": "Dup", "password": "Pass@123", "role": "STAFF"},
        )
        self.assertEqual(duplicate.status_code, 409)

    def test_staff_cannot_manage_users(self):
        self.current_user = self.users["staff1"]
        self.assertEqual(self.client.get("/api/users").status_code, 403)
        self.assertEqual(
            self.client.post(
                "/api/users",
                json={"login_id": "x123", "name": "X", "password": "Pass@123", "role": "STAFF"},
            ).status_code,
            403,
        )

    def test_manager_lists_only_staff_admin_lists_both(self):
        self.current_user = self.users["manager1"]
        manager_view = self.client.get("/api/users").json()
        self.assertEqual({u["role"] for u in manager_view}, {ROLE_STAFF})

        self.current_user = self.users["admin1"]
        admin_view = self.client.get("/api/users").json()
        self.assertEqual({u["role"] for u in admin_view}, {ROLE_STAFF, ROLE_MANAGER})
        self.assertEqual([u for u in admin_view if u["role"] == ROLE_ADMIN], [])

    def test_manager_cannot_edit_manager_or_change_roles(self):
        self.current_user = self.users["manager1"]
        self.assertEqual(
            self.client.put(f"/api/users/{self.users['manager2'].id}", json={"name": "Hacked"}).status_code,
            403,
        )
        self.assertEqual(
            self.client.put(f"/api/users/{self.users['staff1'].id}", json={"role": "MANAGER"}).status_code,
            403,
        )
        renamed = self.client.put(f"/api/users/{self.users['staff1'].id}", json={"name": "Renamed"})
        self.assertEqual(renamed.status_code, 200)
        self.assertEqual(renamed.json()["name"], "Renamed")
        deactivated = self.client.put(f"/api/users/{self.users['staff1'].id}", json={"active": False})
        self.assertEqual(deactivated.status_code, 200)
        self.assertFalse(deactivated.json()["active"])
        self.assertEqual(self.login("staff1").status_code, 401)

    def test_admin_can_change_role_and_reset_password(self):
        self.current_user = self.users["admin1"]
        promoted = self.client.put(f"/api/users/{self.users['staff2'].id}", json={"role": "MANAGER"})
        self.assertEqual(promoted.status_code, 200)
        self.assertEqual(promoted.json()["role"], ROLE_MANAGER)

        reset = self.client.put(
            f"/api/users/{self.users['staff2'].id}/password", json={"password": "NewPass@123"}
        )
        self.assertEqual(reset.status_code, 200)
        self.assertEqual(self.login("staff2", "NewPass@123").status_code, 200)
        self.assertEqual(self.login("staff2", "Secret@123").status_code, 401)

    def test_admin_account_cannot_be_modified_through_staff_management(self):
        self.current_user = self.users["manager1"]
        self.assertEqual(
            self.client.put(f"/api/users/{self.users['admin1'].id}", json={"active": False}).status_code,
            403,
        )
        self.current_user = self.users["admin1"]
        self.assertEqual(
            self.client.put(f"/api/users/{self.users['admin1'].id}", json={"active": False}).status_code,
            403,
        )
        self.assertEqual(
            self.client.put(f"/api/users/{self.users['admin1'].id}", json={"role": "STAFF"}).status_code,
            403,
        )

    # -------------------------------------------------------------- stats

    def test_admin_stats_totals(self):
        first = self.create_collection(amount="100").json()      # staff1, pending
        second = self.create_collection(amount="250", user="staff2").json()
        self.current_user = self.users["manager1"]
        self.client.post(f"/api/collections/{second['id']}/approve")

        self.current_user = self.users["admin1"]
        stats = self.client.get("/api/stats").json()
        self.assertEqual(stats["pending"]["count"], 1)
        self.assertEqual(stats["pending"]["amount"], 100.0)
        self.assertEqual(stats["approved"]["count"], 1)
        self.assertEqual(stats["approved"]["amount"], 250.0)
        self.assertEqual(stats["all_time"]["count"], 2)
        self.assertEqual(stats["all_time"]["amount"], 350.0)
        self.assertEqual(stats["rejected"]["count"], 0)
        self.assertEqual(stats["today_approved"]["amount"], 250.0)
        self.assertEqual(stats["month_approved"]["amount"], 250.0)
        self.assertEqual(first["status"], "PENDING")

    # ------------------------------------------------------------ filters

    def test_manager_filters_by_status_and_staff(self):
        self.create_collection(amount="100")
        self.create_collection(amount="200", user="staff2")
        self.current_user = self.users["manager1"]

        pending = self.client.get("/api/collections", params={"status": "PENDING"}).json()
        self.assertEqual(pending["total"], 2)

        only_staff2 = self.client.get(
            "/api/collections", params={"staff_id": self.users["staff2"].id}
        ).json()
        self.assertEqual(only_staff2["total"], 1)
        self.assertEqual(only_staff2["items"][0]["amount"], 200.0)

    def test_reversed_date_range_rejected(self):
        self.current_user = self.users["manager1"]
        response = self.client.get(
            "/api/collections",
            params={"from_date": "2026-12-10", "to_date": "2026-12-01"},
        )
        self.assertEqual(response.status_code, 400)


if __name__ == "__main__":
    unittest.main()
