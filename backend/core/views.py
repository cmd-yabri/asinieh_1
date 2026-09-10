"""Serves the built React SPA's index.html for any non-API route.

Kept separate from urls.py so the file-read logic (and its error handling)
is easy to find and doesn't clutter the URL config.
"""

from django.conf import settings
from django.http import HttpResponse, HttpResponseNotFound


def spa_index(request):
    """Return the built frontend's index.html, or a clear message if it
    hasn't been built yet (`npm run build` in frontend/)."""
    index_path = settings.FRONTEND_DIST / "index.html"
    if not index_path.exists():
        return HttpResponseNotFound(
            "Frontend build not found. Run `npm run build` in the frontend/ "
            "directory, then restart the server."
        )
    return HttpResponse(index_path.read_text(encoding="utf-8"))
