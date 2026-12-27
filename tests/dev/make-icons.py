"""保留原入口，交由统一的 SVG 构建脚本生成图标。"""
import subprocess
from pathlib import Path

subprocess.run(['node', 'scripts/build-icons.mjs'], cwd=Path(__file__).resolve().parents[2], check=True)
