-- EventForce: harden RLS helper API surface and expose safe role metadata.
-- Helpers that must bypass RLS live in a non-exposed schema. Public wrappers
-- remain SECURITY INVOKER so PostgREST cannot expose privileged functions.

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.is_platform_super_admin()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(
    (SELECT up.is_platform_super_admin FROM public.user_profiles up WHERE up.id = auth.uid()),
    FALSE
  );
$$;

CREATE OR REPLACE FUNCTION private.is_org_member(p_org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT private.is_platform_super_admin() OR EXISTS (
    SELECT 1 FROM public.organisation_members om
    WHERE om.organisation_id = p_org_id
      AND om.user_id = auth.uid()
      AND om.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION private.has_org_permission(p_org_id UUID, p_permission_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT private.is_platform_super_admin() OR EXISTS (
    SELECT 1
    FROM public.organisation_members om
    JOIN public.role_permissions rp ON rp.role_id = om.role_id
    JOIN public.permissions p ON p.id = rp.permission_id
    WHERE om.organisation_id = p_org_id
      AND om.user_id = auth.uid()
      AND om.status = 'active'
      AND p.code = p_permission_code
  );
$$;

REVOKE ALL ON FUNCTION private.is_platform_super_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_org_member(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.has_org_permission(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_platform_super_admin() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_org_member(UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.has_org_permission(UUID, TEXT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.is_platform_super_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = public, private, pg_temp
AS $$ SELECT private.is_platform_super_admin(); $$;

CREATE OR REPLACE FUNCTION public.is_org_member(p_org_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = public, private, pg_temp
AS $$ SELECT private.is_org_member(p_org_id); $$;

CREATE OR REPLACE FUNCTION public.has_org_permission(p_org_id UUID, p_permission_code TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = public, private, pg_temp
AS $$ SELECT private.has_org_permission(p_org_id, p_permission_code); $$;

REVOKE ALL ON FUNCTION public.is_platform_super_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_org_member(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_org_permission(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_platform_super_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_org_member(UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_org_permission(UUID, TEXT) TO authenticated, service_role;

-- These system helper functions are used by policies, not public RPC clients.
REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;

-- Role and permission definitions are non-sensitive metadata. RLS was enabled
-- in migration 001/002; these policies allow authenticated staff to read them.
DROP POLICY IF EXISTS "Authenticated read roles" ON public.roles;
CREATE POLICY "Authenticated read roles" ON public.roles
  FOR SELECT TO authenticated USING (TRUE);
DROP POLICY IF EXISTS "Authenticated read permissions" ON public.permissions;
CREATE POLICY "Authenticated read permissions" ON public.permissions
  FOR SELECT TO authenticated USING (TRUE);
DROP POLICY IF EXISTS "Authenticated read role permissions" ON public.role_permissions;
CREATE POLICY "Authenticated read role permissions" ON public.role_permissions
  FOR SELECT TO authenticated USING (TRUE);
