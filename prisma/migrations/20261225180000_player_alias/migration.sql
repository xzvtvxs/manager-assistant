-- CreateTable
CREATE TABLE "PlayerAlias" (
    "playerId" TEXT NOT NULL PRIMARY KEY,
    "alias" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "PlayerAlias_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
