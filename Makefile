# Linux and macOS. Run `make help` for the list.
PYTHON ?= python3
VENV := .venv
BIN := $(VENV)/bin
DB_PATH ?= $(CURDIR)/orderbook.db

.PHONY: help setup lint test build check run run-api run-bff e2e docker clean

help:
	@echo "setup    create .venv and install Python and Node packages"
	@echo "lint     ruff and eslint"
	@echo "test     pytest and the Node test suites"
	@echo "build    BFF and React build"
	@echo "check    lint, type check, build, test"
	@echo "run      API and BFF together (DASHBOARD_UI=react for the React page)"
	@echo "e2e      browser parity test (needs: npx playwright install chromium)"
	@echo "docker   build both images"

setup:
	$(PYTHON) -m venv $(VENV)
	$(BIN)/pip install -r requirements-dev.txt
	npm ci

lint:
	$(BIN)/ruff check .
	npm run lint

build:
	npm run build

test: build
	REQUIRE_PARITY=1 $(BIN)/pytest
	npm test

check: lint
	npm run typecheck
	$(MAKE) test

run: build
	DB_PATH=$(DB_PATH) scripts/linux/run.sh

run-api:
	DB_PATH=$(DB_PATH) $(BIN)/uvicorn app.api:app --host 127.0.0.1 --port 8000

run-bff: build
	npm run start -w @orderbook/bff

e2e: build
	npm run e2e -w @orderbook/frontend-react

docker:
	docker build -t orderbook-monitor .
	docker build -f services/bff/Dockerfile -t orderbook-bff .

clean:
	rm -rf services/bff/dist frontend-react/dist frontend-react/test-results
