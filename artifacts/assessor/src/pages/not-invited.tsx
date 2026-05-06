import { useClerk } from "@clerk/react";
import { ShieldOff } from "lucide-react";
import { Button } from "@/components/ui/button";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

export default function NotInvited() {
  const { signOut } = useClerk();

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="flex justify-center">
          <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center">
            <ShieldOff className="w-8 h-8 text-destructive" />
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-serif font-bold text-foreground">Access not granted</h1>
          <p className="text-muted-foreground leading-relaxed">
            Your email address hasn't been added to the Coach Developer Hub.
            Contact your administrator to request access.
          </p>
        </div>

        <div className="bg-muted/40 rounded-lg px-5 py-4 text-sm text-muted-foreground text-left space-y-1">
          <p className="font-medium text-foreground">What to do next</p>
          <ul className="list-disc list-inside space-y-1">
            <li>Ask your Canada Soccer administrator to add your email in User Management</li>
            <li>You'll receive an invitation email with a link to complete setup</li>
            <li>Make sure you're using the exact email your administrator registered</li>
          </ul>
        </div>

        <Button
          variant="outline"
          onClick={() => signOut({ redirectUrl: `${basePath}/` })}
          className="w-full"
        >
          Sign out and try a different account
        </Button>
      </div>
    </div>
  );
}
