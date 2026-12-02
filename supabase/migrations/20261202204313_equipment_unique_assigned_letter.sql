create unique index equipment_items_unique_assigned_letter on studio_access_private.equipment_items(equipment_letter) where equipment_letter <> '';
