-- AlterTable
ALTER TABLE "users" ADD COLUMN     "steps_goal" INTEGER;

-- CreateTable
CREATE TABLE "day_logs" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "marked" BOOLEAN NOT NULL,
    "steps" INTEGER,
    "steps_goal" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "day_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "day_logs_user_id_date_key" ON "day_logs"("user_id", "date");

-- AddForeignKey
ALTER TABLE "day_logs" ADD CONSTRAINT "day_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
