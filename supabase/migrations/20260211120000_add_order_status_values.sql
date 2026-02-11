-- Add missing order status values for the tracking timeline
-- The timeline shows: pending -> confirmed -> preparing -> ready -> delivered -> completed

-- Add 'preparing' status
ALTER TYPE order_status ADD VALUE IF NOT EXISTS 'preparing';

-- Add 'ready' status
ALTER TYPE order_status ADD VALUE IF NOT EXISTS 'ready';

-- Add 'delivered' status
ALTER TYPE order_status ADD VALUE IF NOT EXISTS 'delivered';
