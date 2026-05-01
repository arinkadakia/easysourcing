PYTHON = /opt/anaconda3/bin/python3
UVICORN = /opt/anaconda3/bin/uvicorn
CELERY = /opt/anaconda3/bin/celery

install:
	pip3 install -r requirements.txt

dev:
	$(UVICORN) app.main:app --reload --port 8000

background:
	$(CELERY) -A celery_app.celery worker --beat --loglevel=info --scheduler celery.beat:PersistentScheduler

worker:
	$(CELERY) -A celery_app.celery worker --loglevel=info

beat:
	$(CELERY) -A celery_app.celery beat --loglevel=info

flower:
	$(CELERY) -A celery_app.celery flower --port=5555
