from fastapi.testclient import TestClient
from backend.app import app


def test_reader_pages_support_direct_access_without_swallowing_api_errors():
    client=TestClient(app)
    for route in ['/','/medals','/countries','/women','/sports','/insights','/methods']:
        response=client.get(route)
        assert response.status_code==200
        assert 'text/html' in response.headers['content-type']
        assert '<div id="app"></div>' in response.text
    assert client.get('/api/not-a-real-endpoint').status_code==404
    assert client.get('/not-a-page').status_code==404
