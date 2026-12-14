"""Allowlist official Estedad font assets by exact bytes."""
import hashlib

FONTS = {
    'assets/fonts/Estedad-Bold.woff2': 'b12992482101db4f826dc003411d675883f64a63cf499e12261cc4240614114f',
    'assets/fonts/Estedad-Regular.woff2': '5ee503d9d7b5a8e2c4e9915d6ac9c407afaca5e1c856d8a8d59197a48bbd555f',
    'assets/fonts/Estedad-variable.woff2': '18a2278ad5c9c2f60e034270ea2d5856d04c4e984e47c65483aa63b41e3c5a1e',
}


def verify_fonts(root, allowlist_file_types):
    assets = root / 'assets'
    actual = {p.relative_to(root).as_posix() for p in assets.rglob('*')
              if p.is_file() and p.suffix.lower() in allowlist_file_types}
    assert actual == FONTS.keys(), actual
    for path, digest in FONTS.items():
        data = (root / path).read_bytes()
        assert data.startswith(b'wOF2') and hashlib.sha256(data).hexdigest() == digest, path
    assert b'SIL OPEN FONT LICENSE Version 1.1' in (assets / 'fonts/OFL-Estedad.txt').read_bytes()
