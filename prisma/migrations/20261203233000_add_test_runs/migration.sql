-- CreateTable
CREATE TABLE "run_sources" (
    "id" TEXT NOT NULL,
    "project" TEXT NOT NULL,
    "emulatorId" TEXT NOT NULL,
    "indexUrl" TEXT NOT NULL,
    "readAt" TIMESTAMP(3),
    "error" TEXT,

    CONSTRAINT "run_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_runs" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "sha256" TEXT NOT NULL,
    "buildKind" TEXT NOT NULL,
    "pr" INTEGER,
    "commit" TEXT NOT NULL,
    "ranAt" TIMESTAMP(3) NOT NULL,
    "kind" TEXT NOT NULL,
    "subjectKey" TEXT NOT NULL,
    "machineKey" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "test_runs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "run_sources_project_key" ON "run_sources"("project");

-- CreateIndex
CREATE INDEX "test_runs_sourceId_pr_idx" ON "test_runs"("sourceId", "pr");

-- CreateIndex
CREATE INDEX "test_runs_sourceId_buildKind_ranAt_idx" ON "test_runs"("sourceId", "buildKind", "ranAt");

-- CreateIndex
CREATE UNIQUE INDEX "test_runs_sourceId_runId_key" ON "test_runs"("sourceId", "runId");

-- AddForeignKey
ALTER TABLE "run_sources" ADD CONSTRAINT "run_sources_emulatorId_fkey" FOREIGN KEY ("emulatorId") REFERENCES "Emulator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_runs" ADD CONSTRAINT "test_runs_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "run_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

