import unittest

from fastapi.testclient import TestClient

from main import app

client = TestClient(app)


class HealthTests(unittest.TestCase):
    def test_health_endpoint(self):
        response = client.get("/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok", "service": "cashmanagement-api"})

    def test_health_is_public(self):
        # No auth dependency on the liveness probe.
        response = client.get("/health")
        self.assertNotEqual(response.status_code, 401)
        self.assertNotEqual(response.status_code, 403)


if __name__ == "__main__":
    unittest.main()
