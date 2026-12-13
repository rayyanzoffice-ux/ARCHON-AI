from pathlib import Path
exec(Path(__file__).with_name("plaza.py").read_text().split(" for ext in")[0]+"""
 act('compare');shot('cores4')
 t.locator('#plmodal [data-p^="core/"]').first.click()
 act('undo')
 act('study');shot('review4')
 assert '280' in t.inner_text('#plmodal')
 t.fill('#plinpressure','40')
 t.locator('#plmodal button[type=submit]').click()
 act('study');assert 'paths need review' in t.inner_text('#plmodal')
 assert '0 paths need review' != t.locator('#plmodal summary').nth(1).inner_text()
 act('cancel');act('undo');act('layer/electrical')
 t.fill('#plsearch','Switch');t.locator('#pllist button').first.click()
 assert 'Linked controls' in t.inner_text('#plright')
 t.locator('#plright [data-p^="trace/"]').first.click()
 assert 'Light' in t.inner_text('#plright h3:first-child')
 shot('control4')
 assert not errors
""")
