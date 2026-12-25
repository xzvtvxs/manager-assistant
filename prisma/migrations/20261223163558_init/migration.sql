-- CreateTable
CREATE TABLE "ImportRun" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "asOf" TEXT NOT NULL,
    "playerCount" INTEGER NOT NULL,
    "dialogCount" INTEGER NOT NULL,
    "messageCount" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Player" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "brand" TEXT,
    "geo" TEXT,
    "language" TEXT,
    "status" TEXT,
    "manager" TEXT,
    "vipSince" TEXT,
    "accountStatus" TEXT,
    "deposits30dUsd" REAL,
    "deposits30dCount" INTEGER,
    "depositsPrev30dUsd" REAL,
    "depositsPrev30dCount" INTEGER,
    "lastDepositAt" TEXT,
    "failedDeposits7d" INTEGER,
    "withdrawals30dUsd" REAL,
    "lastWithdrawalAt" TEXT,
    "pendingWithdrawalUsd" REAL,
    "bonuses30dUsd" REAL,
    "bonuses30dCount" INTEGER,
    "lastLoginAt" TEXT,
    "birthday" TEXT,
    "favoriteGame" TEXT
);

-- CreateTable
CREATE TABLE "Dialog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "playerId" TEXT NOT NULL,
    "manager" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "inputFingerprint" TEXT NOT NULL,
    CONSTRAINT "Dialog_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Message" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "dialogId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "author" TEXT NOT NULL,
    "sentAtRaw" TEXT NOT NULL,
    "sentAt" DATETIME NOT NULL,
    "text" TEXT NOT NULL,
    CONSTRAINT "Message_dialogId_fkey" FOREIGN KEY ("dialogId") REFERENCES "Dialog" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AnalysisRun" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "dialogId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'running',
    "inputFingerprint" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "promptVersion" TEXT NOT NULL,
    "summary" TEXT,
    "replyStatus" TEXT,
    "errorMessage" TEXT,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME,
    CONSTRAINT "AnalysisRun_dialogId_fkey" FOREIGN KEY ("dialogId") REFERENCES "Dialog" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Situation" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "analysisRunId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    CONSTRAINT "Situation_analysisRunId_fkey" FOREIGN KEY ("analysisRunId") REFERENCES "AnalysisRun" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SituationEvidence" (
    "situationId" INTEGER NOT NULL,
    "messageId" TEXT NOT NULL,

    PRIMARY KEY ("situationId", "messageId"),
    CONSTRAINT "SituationEvidence_situationId_fkey" FOREIGN KEY ("situationId") REFERENCES "Situation" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SituationEvidence_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "Message" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ReplyOption" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "analysisRunId" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    "approach" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "isSafeTemplate" BOOLEAN NOT NULL DEFAULT false,
    "usedText" TEXT,
    "usedAt" DATETIME,
    CONSTRAINT "ReplyOption_analysisRunId_fkey" FOREIGN KEY ("analysisRunId") REFERENCES "AnalysisRun" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ActionStep" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "analysisRunId" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "department" TEXT,
    "handoffText" TEXT,
    "status" TEXT NOT NULL DEFAULT 'todo',
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ActionStep_analysisRunId_fkey" FOREIGN KEY ("analysisRunId") REFERENCES "AnalysisRun" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Handoff" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "playerId" TEXT NOT NULL,
    "dialogId" TEXT,
    "stepId" INTEGER,
    "department" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Handoff_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Handoff_dialogId_fkey" FOREIGN KEY ("dialogId") REFERENCES "Dialog" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Handoff_stepId_fkey" FOREIGN KEY ("stepId") REFERENCES "ActionStep" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SignalCheck" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "playerId" TEXT NOT NULL,
    "rule" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'todo',
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SignalCheck_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "QualityNote" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "analysisRunId" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "explanation" TEXT NOT NULL,
    CONSTRAINT "QualityNote_analysisRunId_fkey" FOREIGN KEY ("analysisRunId") REFERENCES "AnalysisRun" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "NoteEvidence" (
    "noteId" INTEGER NOT NULL,
    "messageId" TEXT NOT NULL,

    PRIMARY KEY ("noteId", "messageId"),
    CONSTRAINT "NoteEvidence_noteId_fkey" FOREIGN KEY ("noteId") REFERENCES "QualityNote" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "NoteEvidence_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "Message" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Review" (
    "noteId" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "decision" TEXT NOT NULL,
    "comment" TEXT,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Review_noteId_fkey" FOREIGN KEY ("noteId") REFERENCES "QualityNote" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "Player_manager_idx" ON "Player"("manager");

-- CreateIndex
CREATE INDEX "Dialog_playerId_idx" ON "Dialog"("playerId");

-- CreateIndex
CREATE INDEX "Dialog_manager_idx" ON "Dialog"("manager");

-- CreateIndex
CREATE UNIQUE INDEX "Message_dialogId_position_key" ON "Message"("dialogId", "position");

-- CreateIndex
CREATE INDEX "AnalysisRun_dialogId_id_idx" ON "AnalysisRun"("dialogId", "id");

-- CreateIndex
CREATE INDEX "Situation_analysisRunId_idx" ON "Situation"("analysisRunId");

-- CreateIndex
CREATE UNIQUE INDEX "ReplyOption_analysisRunId_position_key" ON "ReplyOption"("analysisRunId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "ActionStep_analysisRunId_position_key" ON "ActionStep"("analysisRunId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "Handoff_stepId_key" ON "Handoff"("stepId");

-- CreateIndex
CREATE INDEX "Handoff_playerId_idx" ON "Handoff"("playerId");

-- CreateIndex
CREATE INDEX "Handoff_status_idx" ON "Handoff"("status");

-- CreateIndex
CREATE UNIQUE INDEX "SignalCheck_playerId_rule_fingerprint_key" ON "SignalCheck"("playerId", "rule", "fingerprint");

-- CreateIndex
CREATE INDEX "QualityNote_analysisRunId_idx" ON "QualityNote"("analysisRunId");
