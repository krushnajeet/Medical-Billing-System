#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Aarogyam Scheduled Backup Script
Called by Windows Task Scheduler every day at midnight.
Exit code 0 = success, 1 = failure.
"""
import sys
import os
import logging
from datetime import datetime

# Ensure the project root is on the path
ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

BACKUP_LOG = os.path.join(ROOT_DIR, "backups", "scheduler.log")
os.makedirs(os.path.dirname(BACKUP_LOG), exist_ok=True)

logging.basicConfig(
    filename=BACKUP_LOG,
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger("aarogyam.scheduled_backup")


def main() -> int:
    logger.info("=== Scheduled backup started ===")
    try:
        from backend.backup_manager import BackupManager
        bm = BackupManager()

        # Cleanup old backups first
        try:
            from backend.settings_manager import get_settings_manager
            sm = get_settings_manager()
            max_count = sm.get("backup.backupRetentionCount", 30)
        except Exception:
            max_count = 30

        deleted = bm.cleanup_old_backups(max_count=max_count)
        if deleted:
            logger.info(f"Cleaned up {len(deleted)} old backup(s): {deleted}")

        # Create the automatic backup
        entry = bm.create_backup(backup_type="automatic", note="Scheduled midnight backup")
        logger.info(f"Backup created: {entry['filename']} ({entry['file_size_human']})")
        logger.info("=== Scheduled backup completed successfully ===")
        return 0

    except Exception as e:
        logger.error(f"Scheduled backup FAILED: {e}", exc_info=True)
        return 1


if __name__ == "__main__":
    sys.exit(main())
