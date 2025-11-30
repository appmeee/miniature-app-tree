"use client"

import React from 'react'
import { signIn } from 'next-auth/react'
import { useSearchParams, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Mail, MessageSquare, Hash, Shield, Lock, AlertCircle, User, Eye, EyeOff } from 'lucide-react'
import { GmailIcon, SlackIcon, DiscordIcon } from '@/components/icons/channel-icons'

export default function SignInPage() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const callbackUrl = searchParams.get('callbackUrl') || '/'
  const error = searchParams.get('error')

  // Demo login state
  const [username, setUsername] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [showPassword, setShowPassword] = React.useState(false)
  const [isLoading, setIsLoading] = React.useState(false)
  const [demoError, setDemoError] = React.useState('')

  const providers = [
    {
      id: 'google',
      name: 'Google',
      icon: GmailIcon,
      description: 'Sign in with your Google account'
    },
    {
      id: 'slack',
      name: 'Slack',
      icon: SlackIcon,
      description: 'Sign in with your Slack workspace'
    },
    {
      id: 'discord',
      name: 'Discord',
      icon: DiscordIcon,
      description: 'Sign in with your Discord account'
    }
  ]

  const handleSignIn = async (provider: string) => {
    await signIn(provider, { callbackUrl })
  }

  // Temporary demo login
  const handleDemoLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setDemoError('')

    // Simulate login delay
    await new Promise(resolve => setTimeout(resolve, 1000))

    // Check demo credentials
    if (username === 'demo' && password === 'demo123') {
      // Set demo cookie
      document.cookie = `demo-user=true; path=/; max-age=3600` // 1 hour

      // Store demo session in localStorage (temporary)
      localStorage.setItem('demoUser', JSON.stringify({
        id: 'demo-user-1',
        name: 'Demo User',
        email: 'demo@appmeee.com',
        image: '/avatar-demo.png'
      }))
      router.push(callbackUrl)
    } else {
      setDemoError('Invalid credentials. Use username: demo, password: demo123')
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-4">
          <div className="flex justify-center">
            <div className="p-3 bg-primary/10 rounded-full">
              <Shield className="h-10 w-10 text-primary" />
            </div>
          </div>
          <CardTitle className="text-2xl">Welcome to AppMeee</CardTitle>
          <CardDescription>
            Secure unified messaging platform
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Error Message */}
          {(error || demoError) && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                {demoError || (error === 'SessionExpired'
                  ? 'Your session has expired. Please sign in again.'
                  : 'An error occurred during sign in. Please try again.')}
              </AlertDescription>
            </Alert>
          )}

          {/* Zero Trust Notice */}
          <Alert className="bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800">
            <Lock className="h-4 w-4" />
            <AlertDescription className="text-sm">
              <strong>Zero Trust Security</strong>
              <br />
              All sessions are continuously verified for your security.
            </AlertDescription>
          </Alert>

          <Tabs defaultValue="demo" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="demo">Demo Login</TabsTrigger>
              <TabsTrigger value="oauth">OAuth Login</TabsTrigger>
            </TabsList>

            {/* Demo Login Tab */}
            <TabsContent value="demo" className="space-y-4">
              <form onSubmit={handleDemoLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="username">Username</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="username"
                      placeholder="Enter demo"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="pl-10"
                      required
                      autoComplete="username"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Enter demo123"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pl-10 pr-10"
                      required
                      autoComplete="current-password"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </div>

                <Alert>
                  <AlertDescription className="text-xs">
                    <strong>Demo Credentials:</strong>
                    <br />
                    Username: <code>demo</code>
                    <br />
                    Password: <code>demo123</code>
                  </AlertDescription>
                </Alert>

                <Button
                  type="submit"
                  className="w-full"
                  disabled={isLoading}
                >
                  {isLoading ? 'Signing in...' : 'Sign in to Demo'}
                </Button>
              </form>
            </TabsContent>

            {/* OAuth Login Tab */}
            <TabsContent value="oauth" className="space-y-3">
              {providers.map((provider) => {
                const Icon = provider.icon
                return (
                  <Button
                    key={provider.id}
                    onClick={() => handleSignIn(provider.id)}
                    variant="outline"
                    className="w-full h-12 justify-start gap-3"
                  >
                    <Icon size={20} />
                    <span className="flex-1 text-left">Continue with {provider.name}</span>
                  </Button>
                )
              })}
            </TabsContent>
          </Tabs>
        </CardContent>

        <CardFooter className="flex flex-col space-y-4">
          <Separator />
          <p className="text-center text-xs text-muted-foreground">
            By signing in, you agree to our{' '}
            <a href="#" className="font-medium text-primary hover:underline">
              Terms of Service
            </a>{' '}
            and{' '}
            <a href="#" className="font-medium text-primary hover:underline">
              Privacy Policy
            </a>
          </p>

          {/* Security Features */}
          <div className="text-center">
            <p className="text-xs text-muted-foreground">
              🔒 End-to-end encryption • 🛡️ Zero Trust architecture • 📊 Audit logging
            </p>
          </div>
        </CardFooter>
      </Card>
    </div>
  )
}