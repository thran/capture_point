-- DropIndex
DROP INDEX "CapturePoint_code_key";

-- CreateIndex
CREATE UNIQUE INDEX "CapturePoint_gameId_code_key" ON "CapturePoint"("gameId", "code");
