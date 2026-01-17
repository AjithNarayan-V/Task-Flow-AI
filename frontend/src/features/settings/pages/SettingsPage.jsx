import { Button, Card, Input } from '@/components/ui';
import { useAuth } from '@/features/auth/context/AuthContext';
import {
  BellIcon,
  CheckIcon,
  GlobeAltIcon,
  KeyIcon,
  MoonIcon,
  PaintBrushIcon,
  ShieldCheckIcon,
  SunIcon,
  UserCircleIcon,
} from '@heroicons/react/24/outline';
import { useState } from 'react';
import toast from 'react-hot-toast';

const tabs = [
  { id: 'profile', name: 'Profile', icon: UserCircleIcon },
  { id: 'appearance', name: 'Appearance', icon: PaintBrushIcon },
  { id: 'notifications', name: 'Notifications', icon: BellIcon },
  { id: 'security', name: 'Security', icon: ShieldCheckIcon },
];

export default function SettingsPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('profile');
  const [loading, setLoading] = useState(false);

  // Form states
  const [profileData, setProfileData] = useState({
    username: user?.username || '',
    email: user?.email || '',
    firstName: user?.first_name || '',
    lastName: user?.last_name || '',
  });

  const [appearance, setAppearance] = useState({
    theme: 'system',
    accentColor: 'indigo',
    compactMode: false,
  });

  const [notifications, setNotifications] = useState({
    emailNotifications: true,
    taskReminders: true,
    weeklyDigest: false,
    aiSuggestions: true,
  });

  const handleProfileSave = async () => {
    setLoading(true);
    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1000));
      toast.success('Profile updated successfully!');
    } catch (error) {
      toast.error('Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    toast.success('Password changed successfully!');
  };

  return (
    <div className="max-w-5xl mx-auto">
      {/* Page Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900">Settings</h1>
        <p className="mt-1 text-slate-500">
          Manage your account settings and preferences
        </p>
      </div>

      <div className="flex flex-col lg:flex-row gap-8">
        {/* Sidebar Navigation */}
        <div className="lg:w-64 flex-shrink-0">
          <Card variant="elevated" size="sm">
            <nav className="space-y-1">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`
                    w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all
                    ${activeTab === tab.id
                      ? 'bg-gradient-to-r from-indigo-50 to-purple-50 text-indigo-600'
                      : 'text-slate-600 hover:bg-slate-50'
                    }
                  `}
                >
                  <tab.icon className="h-5 w-5" />
                  {tab.name}
                  {activeTab === tab.id && (
                    <span className="ml-auto h-2 w-2 rounded-full bg-indigo-600" />
                  )}
                </button>
              ))}
            </nav>
          </Card>
        </div>

        {/* Main Content */}
        <div className="flex-1 space-y-6">
          {/* Profile Settings */}
          {activeTab === 'profile' && (
            <>
              <Card variant="elevated" size="md">
                <Card.Header>
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-indigo-100">
                      <UserCircleIcon className="h-5 w-5 text-indigo-600" />
                    </div>
                    <div>
                      <Card.Title>Profile Information</Card.Title>
                      <Card.Description>Update your personal information</Card.Description>
                    </div>
                  </div>
                </Card.Header>
                <Card.Body>
                  <div className="flex items-center gap-6 mb-6 pb-6 border-b border-slate-200">
                    <div className="h-24 w-24 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-3xl font-bold shadow-lg shadow-indigo-500/30">
                      {profileData.username?.charAt(0).toUpperCase() || 'U'}
                    </div>
                    <div>
                      <Button variant="secondary" size="sm">Change Avatar</Button>
                      <p className="text-xs text-slate-500 mt-2">
                        JPG, PNG or GIF. Max size 2MB
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input
                      label="Username"
                      value={profileData.username}
                      onChange={(e) => setProfileData({ ...profileData, username: e.target.value })}
                    />
                    <Input
                      label="Email"
                      type="email"
                      value={profileData.email}
                      onChange={(e) => setProfileData({ ...profileData, email: e.target.value })}
                    />
                    <Input
                      label="First Name"
                      value={profileData.firstName}
                      onChange={(e) => setProfileData({ ...profileData, firstName: e.target.value })}
                    />
                    <Input
                      label="Last Name"
                      value={profileData.lastName}
                      onChange={(e) => setProfileData({ ...profileData, lastName: e.target.value })}
                    />
                  </div>
                </Card.Body>
                <Card.Footer className="flex justify-end">
                  <Button loading={loading} onClick={handleProfileSave}>
                    Save Changes
                  </Button>
                </Card.Footer>
              </Card>
            </>
          )}

          {/* Appearance Settings */}
          {activeTab === 'appearance' && (
            <>
              <Card variant="elevated" size="md">
                <Card.Header>
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-purple-100">
                      <PaintBrushIcon className="h-5 w-5 text-purple-600" />
                    </div>
                    <div>
                      <Card.Title>Theme</Card.Title>
                      <Card.Description>Choose your preferred theme</Card.Description>
                    </div>
                  </div>
                </Card.Header>
                <Card.Body>
                  <div className="grid grid-cols-3 gap-4">
                    {[
                      { value: 'light', label: 'Light', icon: SunIcon },
                      { value: 'dark', label: 'Dark', icon: MoonIcon },
                      { value: 'system', label: 'System', icon: GlobeAltIcon },
                    ].map((theme) => (
                      <button
                        key={theme.value}
                        onClick={() => setAppearance({ ...appearance, theme: theme.value })}
                        className={`
                          relative p-4 rounded-xl border-2 transition-all
                          ${appearance.theme === theme.value
                            ? 'border-indigo-500 bg-indigo-50'
                            : 'border-slate-200 hover:border-slate-300'
                          }
                        `}
                      >
                        {appearance.theme === theme.value && (
                          <div className="absolute top-2 right-2 h-5 w-5 rounded-full bg-indigo-500 flex items-center justify-center">
                            <CheckIcon className="h-3 w-3 text-white" />
                          </div>
                        )}
                        <theme.icon className={`h-8 w-8 mx-auto mb-2 ${appearance.theme === theme.value
                            ? 'text-indigo-600'
                            : 'text-slate-400'
                          }`} />
                        <p className={`text-sm font-medium ${appearance.theme === theme.value
                            ? 'text-indigo-600'
                            : 'text-slate-600'
                          }`}>
                          {theme.label}
                        </p>
                      </button>
                    ))}
                  </div>
                </Card.Body>
              </Card>

              <Card variant="elevated" size="md">
                <Card.Header>
                  <Card.Title>Accent Color</Card.Title>
                  <Card.Description>Customize your interface color</Card.Description>
                </Card.Header>
                <Card.Body>
                  <div className="flex items-center gap-3">
                    {[
                      { value: 'indigo', color: 'bg-indigo-500' },
                      { value: 'purple', color: 'bg-purple-500' },
                      { value: 'blue', color: 'bg-blue-500' },
                      { value: 'emerald', color: 'bg-emerald-500' },
                      { value: 'amber', color: 'bg-amber-500' },
                      { value: 'red', color: 'bg-red-500' },
                    ].map((color) => (
                      <button
                        key={color.value}
                        onClick={() => setAppearance({ ...appearance, accentColor: color.value })}
                        className={`
                          h-10 w-10 rounded-xl ${color.color} transition-all
                          ${appearance.accentColor === color.value
                            ? 'ring-2 ring-offset-2 ring-offset-white ring-slate-900 scale-110'
                            : 'hover:scale-105'
                          }
                        `}
                      >
                        {appearance.accentColor === color.value && (
                          <CheckIcon className="h-5 w-5 text-white mx-auto" />
                        )}
                      </button>
                    ))}
                  </div>
                </Card.Body>
              </Card>
            </>
          )}

          {/* Notification Settings */}
          {activeTab === 'notifications' && (
            <Card variant="elevated" size="md">
              <Card.Header>
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-amber-100">
                    <BellIcon className="h-5 w-5 text-amber-600" />
                  </div>
                  <div>
                    <Card.Title>Notification Preferences</Card.Title>
                    <Card.Description>Choose what notifications you receive</Card.Description>
                  </div>
                </div>
              </Card.Header>
              <Card.Body>
                <div className="space-y-4">
                  {[
                    { key: 'emailNotifications', label: 'Email Notifications', description: 'Receive email updates about your tasks' },
                    { key: 'taskReminders', label: 'Task Reminders', description: 'Get reminded about upcoming due dates' },
                    { key: 'weeklyDigest', label: 'Weekly Digest', description: 'Receive a weekly summary of your progress' },
                    { key: 'aiSuggestions', label: 'AI Suggestions', description: 'Get smart suggestions from our AI assistant' },
                  ].map((item) => (
                    <div key={item.key} className="flex items-center justify-between p-4 rounded-xl bg-slate-50">
                      <div>
                        <p className="font-medium text-slate-900">{item.label}</p>
                        <p className="text-sm text-slate-500">{item.description}</p>
                      </div>
                      <button
                        onClick={() => setNotifications({ ...notifications, [item.key]: !notifications[item.key] })}
                        className={`
                          relative h-6 w-11 rounded-full transition-colors
                          ${notifications[item.key]
                            ? 'bg-indigo-600'
                            : 'bg-slate-300'
                          }
                        `}
                      >
                        <span
                          className={`
                            absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform
                            ${notifications[item.key] ? 'translate-x-5' : 'translate-x-0'}
                          `}
                        />
                      </button>
                    </div>
                  ))}
                </div>
              </Card.Body>
            </Card>
          )}

          {/* Security Settings */}
          {activeTab === 'security' && (
            <>
              <Card variant="elevated" size="md">
                <Card.Header>
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-red-100">
                      <KeyIcon className="h-5 w-5 text-red-600" />
                    </div>
                    <div>
                      <Card.Title>Change Password</Card.Title>
                      <Card.Description>Update your password to keep your account secure</Card.Description>
                    </div>
                  </div>
                </Card.Header>
                <Card.Body>
                  <form onSubmit={handlePasswordChange} className="space-y-4">
                    <Input
                      type="password"
                      label="Current Password"
                      placeholder="Enter your current password"
                    />
                    <Input
                      type="password"
                      label="New Password"
                      placeholder="Enter your new password"
                    />
                    <Input
                      type="password"
                      label="Confirm New Password"
                      placeholder="Confirm your new password"
                    />
                    <Button type="submit">Update Password</Button>
                  </form>
                </Card.Body>
              </Card>

              <Card variant="elevated" size="md">
                <Card.Header>
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-emerald-100">
                      <ShieldCheckIcon className="h-5 w-5 text-emerald-600" />
                    </div>
                    <div>
                      <Card.Title>Two-Factor Authentication</Card.Title>
                      <Card.Description>Add an extra layer of security</Card.Description>
                    </div>
                  </div>
                </Card.Header>
                <Card.Body>
                  <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50">
                    <div>
                      <p className="font-medium text-slate-900">Enable 2FA</p>
                      <p className="text-sm text-slate-500">
                        Protect your account with two-factor authentication
                      </p>
                    </div>
                    <Button variant="secondary" size="sm">Enable</Button>
                  </div>
                </Card.Body>
              </Card>

              <Card variant="colored" accentColor="red" size="md">
                <Card.Header>
                  <Card.Title className="text-red-600">Danger Zone</Card.Title>
                </Card.Header>
                <Card.Body>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-slate-900">Delete Account</p>
                      <p className="text-sm text-slate-500">
                        Permanently delete your account and all data
                      </p>
                    </div>
                    <Button variant="danger" size="sm">Delete Account</Button>
                  </div>
                </Card.Body>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
