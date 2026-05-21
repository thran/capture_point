-- CreateTable
CREATE TABLE "PointTriplet" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "gameId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "bonusPerMinute" REAL NOT NULL DEFAULT 5,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PointTriplet_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ScoringMoment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "gameId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "scheduledAt" DATETIME NOT NULL,
    "multiplier" REAL NOT NULL DEFAULT 1,
    "triggeredAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ScoringMoment_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ScoringMomentAward" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "momentId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "points" REAL NOT NULL,
    CONSTRAINT "ScoringMomentAward_momentId_fkey" FOREIGN KEY ("momentId") REFERENCES "ScoringMoment" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ScoringMomentAward_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team" ("id") ON DELETE CASCADE ON UPDATE CASCADE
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
    "tripletId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CapturePoint_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CapturePoint_tripletId_fkey" FOREIGN KEY ("tripletId") REFERENCES "PointTriplet" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_CapturePoint" ("code", "createdAt", "description", "gameId", "id", "latitude", "longitude", "name", "radiusMeters", "updatedAt", "value") SELECT "code", "createdAt", "description", "gameId", "id", "latitude", "longitude", "name", "radiusMeters", "updatedAt", "value" FROM "CapturePoint";
DROP TABLE "CapturePoint";
ALTER TABLE "new_CapturePoint" RENAME TO "CapturePoint";
CREATE UNIQUE INDEX "CapturePoint_code_key" ON "CapturePoint"("code");
CREATE INDEX "CapturePoint_gameId_idx" ON "CapturePoint"("gameId");
CREATE INDEX "CapturePoint_tripletId_idx" ON "CapturePoint"("tripletId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "PointTriplet_gameId_idx" ON "PointTriplet"("gameId");

-- CreateIndex
CREATE INDEX "ScoringMoment_gameId_idx" ON "ScoringMoment"("gameId");

-- CreateIndex
CREATE INDEX "ScoringMomentAward_momentId_idx" ON "ScoringMomentAward"("momentId");
