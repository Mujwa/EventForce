-- EventForce: close direct execution of private RLS helpers by anonymous clients.
REVOKE USAGE ON SCHEMA private FROM anon;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

REVOKE ALL ON FUNCTION private.is_platform_super_admin() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.is_org_member(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.has_org_permission(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.is_platform_super_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_org_member(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.has_org_permission(UUID, TEXT) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.is_org_member(p_org_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = public, private, pg_temp
AS $$
  SELECT CASE WHEN (SELECT auth.uid()) IS NULL THEN FALSE
              ELSE private.is_org_member(p_org_id) END;
$$;
REVOKE ALL ON FUNCTION public.is_org_member(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_org_member(UUID) TO anon, authenticated, service_role;
