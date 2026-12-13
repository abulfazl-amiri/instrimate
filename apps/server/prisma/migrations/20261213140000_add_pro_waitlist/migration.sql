CREATE TABLE "ProWaitlistEntry" (
    "email" VARCHAR(320) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProWaitlistEntry_pkey" PRIMARY KEY ("email")
);
