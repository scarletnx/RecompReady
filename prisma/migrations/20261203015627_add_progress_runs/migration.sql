-- CreateTable
CREATE TABLE "progress_runs" (
    "id" TEXT NOT NULL,
    "suite" TEXT NOT NULL,
    "suiteBuild" TEXT,
    "emulatorId" TEXT NOT NULL,
    "systemId" TEXT NOT NULL,
    "hostKind" TEXT NOT NULL,
    "hostLabel" TEXT NOT NULL,
    "buildCommit" TEXT NOT NULL,
    "buildBranch" TEXT,
    "buildDate" TIMESTAMP(3) NOT NULL,
    "ranAt" TIMESTAMP(3) NOT NULL,
    "passed" INTEGER NOT NULL,
    "failed" INTEGER NOT NULL,
    "skipped" INTEGER NOT NULL,
    "details" JSONB NOT NULL,
    "source" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "progress_runs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "progress_runs_systemId_buildDate_idx" ON "progress_runs"("systemId", "buildDate");

-- CreateIndex
CREATE INDEX "progress_runs_emulatorId_buildDate_idx" ON "progress_runs"("emulatorId", "buildDate");

-- AddForeignKey
ALTER TABLE "progress_runs" ADD CONSTRAINT "progress_runs_emulatorId_fkey" FOREIGN KEY ("emulatorId") REFERENCES "Emulator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "progress_runs" ADD CONSTRAINT "progress_runs_systemId_fkey" FOREIGN KEY ("systemId") REFERENCES "System"("id") ON DELETE CASCADE ON UPDATE CASCADE;
