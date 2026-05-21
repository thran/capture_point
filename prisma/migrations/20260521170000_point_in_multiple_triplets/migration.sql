-- CreateTable
CREATE TABLE "_CapturePointToPointTriplet" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,
    CONSTRAINT "_CapturePointToPointTriplet_A_fkey" FOREIGN KEY ("A") REFERENCES "CapturePoint" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "_CapturePointToPointTriplet_B_fkey" FOREIGN KEY ("B") REFERENCES "PointTriplet" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_CapturePoint" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "gameId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "code" TEXT NOT NULL,
    "latitude" REAL NOT NULL,
    "longitude" REAL NOT NULL,
    "radiusMeters" REAL NOT NULL DEFAULT 25,
    "value" REAL NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CapturePoint_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_CapturePoint" ("code", "createdAt", "description", "gameId", "id", "latitude", "longitude", "name", "radiusMeters", "updatedAt", "value") SELECT "code", "createdAt", "description", "gameId", "id", "latitude", "longitude", "name", "radiusMeters", "updatedAt", "value" FROM "CapturePoint";
DROP TABLE "CapturePoint";
ALTER TABLE "new_CapturePoint" RENAME TO "CapturePoint";
CREATE UNIQUE INDEX "CapturePoint_code_key" ON "CapturePoint"("code");
CREATE INDEX "CapturePoint_gameId_idx" ON "CapturePoint"("gameId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "_CapturePointToPointTriplet_AB_unique" ON "_CapturePointToPointTriplet"("A", "B");

-- CreateIndex
CREATE INDEX "_CapturePointToPointTriplet_B_index" ON "_CapturePointToPointTriplet"("B");
