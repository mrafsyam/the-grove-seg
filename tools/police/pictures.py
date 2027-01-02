#!/usr/bin/env python3
"""Shrinks the painted pictures for the game. Usage: python tools/police/pictures.py folder"""
import os, sys
from PIL import Image
to = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'cars'); a, b = (Image.open(f'{sys.argv[1]}/{n}.png') for n in ('colour', 'rough')); w, h = a.size
a.resize((w * 4 // 5, h * 4 // 5), Image.LANCZOS).save(f'{to}/police.webp', quality=88, method=6); b.convert('RGB').resize((w * 2 // 5, h * 2 // 5), Image.LANCZOS).save(f'{to}/police-r.webp', quality=75, method=6)
