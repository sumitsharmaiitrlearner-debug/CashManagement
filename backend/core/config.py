from pydantic_settings import BaseSettings
from urllib.parse import quote


class Settings(BaseSettings):
    PROJECT_NAME: str = "Cash Management"
    API_V1_STR: str = "/api"

    SECRET_KEY: str = "cashmanagement-dev-secret-key-change-in-production"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days

    # Comma-separated list of allowed CORS origins
    CORS_ORIGINS: str = "http://localhost:5174"

    # Dedicated database — intentionally separate from any other project.
    MYSQL_USER: str = "cashapp"
    MYSQL_PASSWORD: str = ""
    MYSQL_HOST: str = "127.0.0.1"
    MYSQL_PORT: int = 3306
    MYSQL_DB: str = "cashmanagement_db"
    MYSQL_SSL: bool = False
    TZ: str = "Asia/Kolkata"

    @property
    def DATABASE_URI(self) -> str:
        base = (
            f"mysql+pymysql://{quote(self.MYSQL_USER)}:{quote(self.MYSQL_PASSWORD)}"
            f"@{self.MYSQL_HOST}:{self.MYSQL_PORT}/{self.MYSQL_DB}?charset=utf8mb4"
        )
        if self.MYSQL_SSL:
            import os
            ca_path = (
                "/etc/ssl/certs/ca-certificates.crt"
                if os.path.exists("/etc/ssl/certs/ca-certificates.crt")
                else "/etc/ssl/cert.pem"
            )
            base += f"&ssl_ca={ca_path}&ssl_mode=REQUIRED"
        return base

    class Config:
        case_sensitive = True
        env_file = ".env"


settings = Settings()
