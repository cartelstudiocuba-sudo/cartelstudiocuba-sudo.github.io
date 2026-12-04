alter table studio_access_private.equipment_kits
 drop constraint equipment_kits_icon_check,
 add constraint equipment_kits_icon_check check (
   split_part(icon, ':', 1) in ('general','camera','makeup','audio','lighting','tools','staff','wardrobe','power','computer','storage','transport','video','clapper','lens','tripod','headphones','speaker','cable','plug','flash','monitor','memory','drone','medical','coffee','water','food','cleaning','art','scissors','mirror','bag','backpack','case','safety','documents','calendar','phone','wifi')
   and (position(':' in icon) = 0 or icon = split_part(icon, ':', 1) || ':' || split_part(icon, ':', 2)
        and split_part(icon, ':', 2) in ('yellow','white','green','blue','purple','pink','orange','red','teal','gray'))
 );
