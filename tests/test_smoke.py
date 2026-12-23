def test_app_packages_importable():
    import app
    import app.exchanges  # noqa: F401  (the import is the test)
