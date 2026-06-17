import os

files_to_process = []
for root, dirs, files in os.walk('.'):
    for f in files:
        if f.endswith('.html'):
            files_to_process.append(os.path.join(root, f))

replacements = [
    # 1. Restore historical job locations to Houston, TX
    ("Gold Tooth Tony’s Detroit Style Pizza — Austin, TX", "Gold Tooth Tony’s Detroit Style Pizza — Houston, TX"),
    ("Gold Tooth Tony's Detroit Style Pizza — Austin, TX", "Gold Tooth Tony's Detroit Style Pizza — Houston, TX"),
    ("Gold Tooth Pizza — Austin, TX", "Gold Tooth Pizza — Houston, TX"),
    ("Thai Kun — Austin, TX", "Thai Kun — Houston, TX"),
    ("Selected Restaurant Concepts — Austin, TX", "Selected Restaurant Concepts — Houston, TX"),
    ("Culinary Institute LeNôtre, Austin, TX", "Culinary Institute LeNôtre, Houston, TX"),
    ("Culinary Institute LeNôtre &mdash; Austin, TX", "Culinary Institute LeNôtre &mdash; Houston, TX"),
    ("Culinary Institute LeNôtre — Austin, TX", "Culinary Institute LeNôtre — Houston, TX"),
    ("Gold Tooth Pizza — Austin, TX", "Gold Tooth Pizza — Houston, TX"),
    ("Gold Tooth Pizza — Austin, TX", "Gold Tooth Pizza — Houston, TX"),
    ("Gold Tooth Pizza &mdash; Austin, TX", "Gold Tooth Pizza &mdash; Houston, TX"),
    ("Gold Tooth Pizza &mdash; Austin, TX", "Gold Tooth Pizza &mdash; Houston, TX"),
    ("Gold Tooth Pizza — Austin, TX", "Gold Tooth Pizza — Houston, TX"),
    
    # 2. Set current contact header to Austin
    # resume.html contact header
    ('<div class="print-header-contact" style="border-bottom: none !important;">\n      <div>Remote / United States</div>', 
     '<div class="print-header-contact" style="border-bottom: none !important;">\n      <div>Austin Area</div>'),
    ('<div>Remote / United States</div>\n      <div>jayme@contextmuse.com</div>',
     '<div>Austin Area</div>\n      <div>jayme@contextmuse.com</div>'),
    
    # jayme_ats_resume.html contact header
    ("Remote / United States | jayme@contextmuse.com", "Austin Area | jayme@contextmuse.com"),
    ("Austin Area | jayme@contextmuse.com", "Austin Area | jayme@contextmuse.com"),
    
    # 3. Correct canonical and Open Graph URLs
    ("https://contextmuse.com/proof/", "https://contextmuse.com/jayme/proof/"),
    ("https://contextmuse.com/og-image.png", "https://contextmuse.com/jayme/og-image.png"),
    ("https://contextmuse.com/404.html", "https://contextmuse.com/jayme/404.html"),
]

for file_path in files_to_process:
    with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
        content = f.read()
    
    modified = False
    for target, replacement in replacements:
        if target in content:
            content = content.replace(target, replacement)
            modified = True
            
    # Also handle main page canonical and URLs for index.html:
    if file_path.endswith('index.html') and 'proof' not in file_path and 'signal-ops' not in file_path:
        content = content.replace('<link rel="canonical" href="https://contextmuse.com/">', '<link rel="canonical" href="https://contextmuse.com/jayme">')
        content = content.replace('<meta property="og:url" content="https://contextmuse.com/">', '<meta property="og:url" content="https://contextmuse.com/jayme">')
        content = content.replace('<meta property="twitter:url" content="https://contextmuse.com/">', '<meta property="twitter:url" content="https://contextmuse.com/jayme">')
        content = content.replace('href="https://contextmuse.com/"', 'href="https://contextmuse.com/jayme"')
        content = content.replace('content="https://contextmuse.com/"', 'content="https://contextmuse.com/jayme"')
        modified = True
        
    if modified:
        with open(file_path, 'w', encoding='utf-8') as f:
            f.write(content)
        print(f"Updated: {file_path}")
