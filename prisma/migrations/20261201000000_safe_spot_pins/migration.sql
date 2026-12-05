-- Admin-editable safe-spot pin position on the campus master plan (percent of image).

ALTER TABLE "SafeSpot" ADD COLUMN "pinX" DOUBLE PRECISION,
  ADD COLUMN "pinY" DOUBLE PRECISION;
