import re

# Fix LoginModal.tsx - escape apostrophe in Don't
content = open('src/components/ui/LoginModal.tsx', 'r', encoding='utf-8').read()
content = content.replace("Don't have an account", "Don't have an account")
open('src/components/ui/LoginModal.tsx', 'w', encoding='utf-8').write(content)

print("Fixed LoginModal.tsx")