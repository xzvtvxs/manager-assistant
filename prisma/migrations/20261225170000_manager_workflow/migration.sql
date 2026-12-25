-- AlterTable
ALTER TABLE "Message" ADD COLUMN "addedAt" DATETIME;

-- AlterTable
ALTER TABLE "ReplyOption" ADD COLUMN "usedMessageId" TEXT REFERENCES "Message" ("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "Handoff" ADD COLUMN "dueDate" TEXT;
ALTER TABLE "Handoff" ADD COLUMN "response" TEXT;

-- CreateTable
CREATE TABLE "Reminder" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "playerId" TEXT NOT NULL,
    "stepId" INTEGER,
    "text" TEXT NOT NULL,
    "dueDate" TEXT NOT NULL,
    "doneAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Reminder_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Reminder_stepId_fkey" FOREIGN KEY ("stepId") REFERENCES "ActionStep" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PlayerNote" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "playerId" TEXT NOT NULL,
    "author" TEXT,
    "text" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "PlayerNote_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Translation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "text" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "ReplyOption_usedMessageId_key" ON "ReplyOption"("usedMessageId");

-- CreateIndex
CREATE UNIQUE INDEX "Reminder_stepId_key" ON "Reminder"("stepId");

-- CreateIndex
CREATE INDEX "Reminder_playerId_idx" ON "Reminder"("playerId");

-- CreateIndex
CREATE INDEX "PlayerNote_playerId_idx" ON "PlayerNote"("playerId");
