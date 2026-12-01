-- CreateTable
CREATE TABLE "insight_headline" (
    "userId" TEXT NOT NULL,
    "generatedFor" DATE NOT NULL,
    "headline" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "insight_headline_pkey" PRIMARY KEY ("userId")
);

-- AddForeignKey
ALTER TABLE "insight_headline" ADD CONSTRAINT "insight_headline_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
