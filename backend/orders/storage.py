
import os
import uuid

import requests

BUCKET = 'payment-proofs'
STYLE_BUCKET = 'style-references'
MAX_BYTES = 5 * 1024 * 1024  # 5 MB


class StorageError(Exception):
    pass


def _base_url():
    url = os.getenv('SUPABASE_URL', '').rstrip('/')
    if not url:
        raise StorageError('SUPABASE_URL is not configured.')
    return f'{url}/storage/v1'


def _headers():
    key = os.getenv('SUPABASE_SERVICE_KEY', '')
    if not key:
        raise StorageError('SUPABASE_SERVICE_KEY is not configured.')
    headers = {'apikey': key}
    # Legacy JWT-style keys also need the Authorization header.
    # New sb_secret_ keys are not JWTs, so we do not send it for them.
    if not key.startswith('sb_'):
        headers['Authorization'] = f'Bearer {key}'
    return headers


def detect_file_type(head):
    """Identify the file by its first bytes, not by the client's filename."""
    if head.startswith(b'\xff\xd8\xff'):
        return 'image/jpeg', 'jpg'
    if head.startswith(b'\x89PNG\r\n\x1a\n'):
        return 'image/png', 'png'
    if head[:4] == b'RIFF' and head[8:12] == b'WEBP':
        return 'image/webp', 'webp'
    if head.startswith(b'%PDF'):
        return 'application/pdf', 'pdf'
    return None, None


def upload_file(bucket, path_prefix, data, content_type, ext):
    """Upload to a private bucket under path_prefix/. Returns the object path."""
    path = f'{path_prefix}/{uuid.uuid4().hex}.{ext}'
    try:
        response = requests.post(
            f'{_base_url()}/object/{bucket}/{path}',
            data=data,
            headers={**_headers(), 'Content-Type': content_type},
            timeout=20,
        )
    except requests.RequestException as exc:
        raise StorageError('Could not reach storage.') from exc
    if response.status_code not in (200, 201):
        raise StorageError(
            f'Upload failed ({response.status_code}): {response.text[:200]}'
        )
    return path


def upload_proof(order_reference, data, content_type, ext):
    """Payment proofs: unchanged behaviour, now built on upload_file."""
    return upload_file(BUCKET, order_reference, data, content_type, ext)


def create_signed_url(path, expires_in=600, bucket=BUCKET):
    """Temporary link to view a private file in the given bucket."""
    try:
        response = requests.post(
            f'{_base_url()}/object/sign/{bucket}/{path}',
            json={'expiresIn': expires_in},
            headers=_headers(),
            timeout=10,
        )
    except requests.RequestException as exc:
        raise StorageError('Could not reach storage.') from exc
    if response.status_code != 200:
        raise StorageError(
            f'Signing failed ({response.status_code}): {response.text[:200]}'
        )
    relative = response.json().get('signedURL', '')
    if not relative:
        raise StorageError('Storage returned no signed URL.')
    if not relative.startswith('/'):
        relative = '/' + relative
    return f'{_base_url()}{relative}'