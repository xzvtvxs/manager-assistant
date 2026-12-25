-- CreateTable
CREATE TABLE "Mailing" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "manager" TEXT,
    "textRu" TEXT NOT NULL,
    "textEn" TEXT NOT NULL,
    "confirmedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "MailingRecipient" (
    "mailingId" INTEGER NOT NULL,
    "playerId" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "text" TEXT,
    "sentAt" DATETIME,

    PRIMARY KEY ("mailingId", "playerId"),
    CONSTRAINT "MailingRecipient_mailingId_fkey" FOREIGN KEY ("mailingId") REFERENCES "Mailing" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MailingRecipient_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "MailingRecipient_playerId_idx" ON "MailingRecipient"("playerId");

