import { Alert, AlertTitle, Box, Typography } from "@mui/material";

export default function SetupNotice({ compact = false }: { compact?: boolean }) {
  return (
    <Alert severity="info" sx={{ "& code": { fontSize: 12, bgcolor: "rgba(0,0,0,0.06)", px: 0.5, borderRadius: 0.5 } }}>
      <AlertTitle>Supabase is not configured</AlertTitle>
      <Typography variant="body2">The admin dashboard needs a Supabase project. The public website keeps working with sample data until then.</Typography>
      {!compact && (
        <Box component="ol" sx={{ pl: 2.5, my: 1, fontSize: 14 }}>
          <li>
            Create a project at supabase.com and run <code>supabase/migrations/0001_init.sql</code>, then <code>supabase/seed.sql</code> in the SQL editor.
          </li>
          <li>
            Copy <code>.env.example</code> to <code>.env.local</code> and set <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>.
          </li>
          <li>Create an admin user under Authentication → Users and add their id to <code>admin_users</code> (see the README).</li>
          <li>Restart the dev server.</li>
        </Box>
      )}
      {compact && (
        <Typography variant="body2" sx={{ mt: 1 }}>
          See the README for setup steps.
        </Typography>
      )}
    </Alert>
  );
}
