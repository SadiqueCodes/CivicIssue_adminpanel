-- Create admin notifications for new issues
-- This trigger creates notifications for all admin users when a new issue is reported

-- Function to create admin notifications for new issues
CREATE OR REPLACE FUNCTION notify_admins_new_issue()
RETURNS TRIGGER AS $$
BEGIN
  -- Create notifications for all admin users
  INSERT INTO notifications (user_id, type, title, message, issue_id)
  SELECT 
    u.user_id,
    'system',
    'New Issue Reported',
    'A new issue "' || NEW.title || '" has been reported in ' || COALESCE(NEW.location->>'address', 'Unknown location'),
    NEW.id
  FROM users u
  WHERE u.role = 'admin' AND u.status = 'active';

  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS notify_admins_on_new_issue ON issues;

-- Create trigger for admin notifications
CREATE TRIGGER notify_admins_on_new_issue
  AFTER INSERT ON issues
  FOR EACH ROW
  EXECUTE FUNCTION notify_admins_new_issue();
