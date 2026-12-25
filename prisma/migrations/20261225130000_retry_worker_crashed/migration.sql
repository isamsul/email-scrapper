-- A job kind for only the sites the worker was stopped on ("worker-crashed").
ALTER TYPE "JobKind" ADD VALUE 'RETRY_CRASHED' BEFORE 'REBUILD';
