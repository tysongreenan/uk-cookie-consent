'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
// Removed Avatar import - using simple div instead
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from '@/components/ui/dropdown-menu'
import { 
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog'
import { 
  Users, 
  UserPlus, 
  MoreVertical, 
  Crown, 
  Shield, 
  Edit, 
  Eye, 
  Trash2,
  Clock,
  CheckCircle,
  XCircle,
  Copy,
  Link as LinkIcon
} from 'lucide-react'
import { toast } from 'react-hot-toast'
import { InviteMemberModal } from './invite-member-modal'
import { invitationsFromApiResponse, type MappedInvitation } from '@/lib/team-invitations'

interface TeamMember {
  id: string
  user_id: string
  role: 'owner' | 'admin' | 'editor' | 'viewer'
  joined_at: string
  user: {
    name: string
    email: string
    image?: string
  }
}

type PendingInvitation = MappedInvitation

interface TeamInfo {
  id: string
  name: string
  owner_id: string
  memberCount: number
  userRole: string
}

export function TeamSettings() {
  const { data: session } = useSession()
  const [teamInfo, setTeamInfo] = useState<TeamInfo | null>(null)
  const [members, setMembers] = useState<TeamMember[]>([])
  const [pendingInvitations, setPendingInvitations] = useState<PendingInvitation[]>([])
  const [loading, setLoading] = useState(true)
  const [showInviteModal, setShowInviteModal] = useState(false)

  useEffect(() => {
    if (!session) return
    if (!session.user?.currentTeamId) {
      setLoading(false)
      setPendingInvitations([])
      return
    }
    fetchTeamData()
  }, [session])

  const fetchTeamData = async () => {
    if (!session?.user?.currentTeamId) return

    try {
      // Fetch team info
      const teamResponse = await fetch(`/api/teams/${session.user.currentTeamId}`)
      const teamData = await teamResponse.json()
      
      if (teamResponse.ok && teamData.success) {
        setTeamInfo(teamData.data)
      } else {
        console.error('Failed to fetch workspace details:', teamData)
        toast.error('Failed to load workspace details')
      }

      // Fetch team members
      const membersResponse = await fetch(`/api/teams/${session.user.currentTeamId}/members`)
      const membersData = await membersResponse.json()
      
      if (membersResponse.ok && membersData.success) {
        setMembers(membersData.data)
      } else {
        console.error('Failed to fetch workspace members:', membersData)
        toast.error('Failed to load workspace members')
      }

      // Fetch pending invitations. Empty / no-permission is a normal empty state.
      const invitationsResponse = await fetch(`/api/teams/${session.user.currentTeamId}/invitations`)
      const invitationsData = await invitationsResponse.json().catch(() => null)
      const invitationsResult = invitationsFromApiResponse({
        ok: invitationsResponse.ok,
        status: invitationsResponse.status,
        body: invitationsData,
      })
      setPendingInvitations(invitationsResult.invitations)
      if (invitationsResult.showErrorToast) {
        console.error('Failed to fetch workspace invitations:', invitationsData)
      }
    } catch (error) {
      console.error('Error fetching team data:', error)
      toast.error('Failed to load team information')
    } finally {
      setLoading(false)
    }
  }

  const handleRemoveMember = async (memberId: string) => {
    if (!confirm('Are you sure you want to remove this member from the workspace?')) {
      return
    }

    try {
      const response = await fetch(`/api/teams/${session?.user?.currentTeamId}/members/${memberId}`, {
        method: 'DELETE'
      })

      const data = await response.json()

      if (response.ok && data.success) {
        toast.success('Member removed successfully')
        fetchTeamData() // Refresh data
      } else {
        toast.error(data.error || 'Failed to remove member')
      }
    } catch (error) {
      console.error('Error removing member:', error)
      toast.error('Failed to remove member')
    }
  }

  const handleChangeRole = async (memberId: string, newRole: string) => {
    try {
      const response = await fetch(`/api/teams/${session?.user?.currentTeamId}/members/${memberId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: newRole })
      })

      const data = await response.json()

      if (response.ok && data.success) {
        toast.success('Member role updated successfully')
        fetchTeamData() // Refresh data
      } else {
        toast.error(data.error || 'Failed to update member role')
      }
    } catch (error) {
      console.error('Error updating member role:', error)
      toast.error('Failed to update member role')
    }
  }

  const handleCancelInvitation = async (invitationId: string) => {
    try {
      const response = await fetch(`/api/teams/${session?.user?.currentTeamId}/invitations/${invitationId}`, {
        method: 'DELETE'
      })

      const data = await response.json()

      if (response.ok && data.success) {
        toast.success('Invitation cancelled')
        fetchTeamData() // Refresh data
      } else {
        toast.error(data.error || 'Failed to cancel invitation')
      }
    } catch (error) {
      console.error('Error cancelling invitation:', error)
      toast.error('Failed to cancel invitation')
    }
  }

  const copyInviteLink = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link)
      toast.success('Invite link copied to clipboard')
    } catch (error) {
      console.error('Error copying to clipboard:', error)
      toast.error('Failed to copy invite link')
    }
  }

  const handleCancelInvitationWithConfirm = async (invitationId: string, email: string) => {
    if (!confirm(`Are you sure you want to cancel the invitation for ${email}?`)) {
      return
    }
    handleCancelInvitation(invitationId)
  }

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'owner':
        return <Crown className="h-4 w-4 text-purple-600" />
      case 'admin':
        return <Shield className="h-4 w-4 text-registry" />
      case 'editor':
        return <Edit className="h-4 w-4 text-green-600" />
      case 'viewer':
        return <Eye className="h-4 w-4 text-muted-foreground" />
      default:
        return <Users className="h-4 w-4 text-muted-foreground" />
    }
  }

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'owner':
        return 'bg-purple-100 text-purple-800 border-purple-200'
      case 'admin':
        return 'bg-sky/50 text-foreground border-sky'
      case 'editor':
        return 'bg-green-100 text-green-800 border-green-200'
      case 'viewer':
        return 'bg-muted text-foreground border-border'
      default:
        return 'bg-muted text-foreground border-border'
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending':
        return <Clock className="h-4 w-4 text-yellow-600" />
      case 'accepted':
        return <CheckCircle className="h-4 w-4 text-green-600" />
      case 'expired':
        return <XCircle className="h-4 w-4 text-red-600" />
      default:
        return <Clock className="h-4 w-4 text-muted-foreground" />
    }
  }

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200'
      case 'accepted':
        return 'bg-green-100 text-green-800 border-green-200'
      case 'expired':
        return 'bg-red-100 text-red-800 border-red-200'
      default:
        return 'bg-muted text-foreground border-border'
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Team Settings</h1>
            <p className="text-muted-foreground">Manage your workspace members and invitations</p>
          </div>
        </div>
        <div className="grid gap-4">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-6">
                <div className="h-4 bg-gray-200 rounded w-1/3 mb-2"></div>
                <div className="h-3 bg-gray-200 rounded w-1/2"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Team Settings</h1>
          <p className="text-muted-foreground">Manage your workspace members and invitations</p>
        </div>
        <Button 
          onClick={() => setShowInviteModal(true)}
          className="flex items-center space-x-2"
        >
          <UserPlus className="h-4 w-4" />
          <span>Invite Member</span>
        </Button>
      </div>

      {/* Workspace Info */}
      {teamInfo && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Users className="h-5 w-5" />
              <span>{teamInfo.name}</span>
            </CardTitle>
            <CardDescription>
              {teamInfo.memberCount} {teamInfo.memberCount === 1 ? 'member' : 'members'} • You are the {teamInfo.userRole}
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      {/* Current Members */}
      <Card>
        <CardHeader>
          <CardTitle>Current Members</CardTitle>
          <CardDescription>
            People who have access to this workspace
          </CardDescription>
        </CardHeader>
        <CardContent>
          {members.length === 0 ? (
            <div className="text-center py-6 text-muted-foreground">
              <Users className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
              <p className="text-sm">No members loaded</p>
            </div>
          ) : (
            <div className="space-y-4">
              {members.map((member) => (
              <div key={member.id} className="flex items-center justify-between p-4 border rounded-lg">
                <div className="flex items-center space-x-3">
                  <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
                    <span className="text-sm font-medium text-muted-foreground">
                      {member.user.name?.charAt(0) || member.user.email.charAt(0)}
                    </span>
                  </div>
                  <div>
                    <p className="font-medium">{member.user.name || 'Unknown User'}</p>
                    <p className="text-sm text-muted-foreground">{member.user.email}</p>
                    <p className="text-xs text-muted-foreground">
                      Joined {new Date(member.joined_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <Badge className={getRoleBadgeColor(member.role)}>
                    {getRoleIcon(member.role)}
                    <span className="ml-1">{member.role}</span>
                  </Badge>
                  {member.role !== 'owner' && teamInfo?.userRole === 'owner' && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent>
                        <DropdownMenuItem onClick={() => handleChangeRole(member.id, 'admin')}>
                          <Shield className="h-4 w-4 mr-2" />
                          Make Admin
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleChangeRole(member.id, 'editor')}>
                          <Edit className="h-4 w-4 mr-2" />
                          Make Editor
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleChangeRole(member.id, 'viewer')}>
                          <Eye className="h-4 w-4 mr-2" />
                          Make Viewer
                        </DropdownMenuItem>
                        <DropdownMenuItem 
                          onClick={() => handleRemoveMember(member.id)}
                          className="text-red-600"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Remove Member
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pending Invitations */}
      <Card>
        <CardHeader>
          <CardTitle>Pending Invitations</CardTitle>
          <CardDescription>
            Invitations that haven&apos;t been accepted yet
          </CardDescription>
        </CardHeader>
        <CardContent>
          {pendingInvitations.length === 0 ? (
            <div className="text-center py-6 text-muted-foreground">
              <UserPlus className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
              <p className="text-sm">No pending invitations</p>
              <Button
                variant="link"
                size="sm"
                onClick={() => setShowInviteModal(true)}
                className="mt-1"
              >
                Invite someone to your workspace
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {pendingInvitations.map((invitation) => (
                <div key={invitation.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border rounded-lg gap-3">
                  <div className="flex items-center space-x-3 min-w-0">
                    <div className="h-10 w-10 bg-muted rounded-full flex items-center justify-center flex-shrink-0">
                      <UserPlus className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium truncate">{invitation.email}</p>
                      <p className="text-sm text-muted-foreground">
                        Invited {new Date(invitation.created_at).toLocaleDateString()}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Expires {new Date(invitation.expires_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center flex-wrap gap-2 sm:flex-nowrap">
                    <Badge className={getStatusBadgeColor(invitation.status)}>
                      {getStatusIcon(invitation.status)}
                      <span className="ml-1">{invitation.status}</span>
                    </Badge>
                    <Badge className={getRoleBadgeColor(invitation.role)}>
                      {getRoleIcon(invitation.role)}
                      <span className="ml-1">{invitation.role}</span>
                    </Badge>
                    {/* invite_link is only sent to owners/admins — the same
                        roles allowed to cancel, so it gates both actions. */}
                    {invitation.invite_link && (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyInviteLink(invitation.invite_link!)}
                          aria-label={`Copy invite link for ${invitation.email}`}
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleCancelInvitationWithConfirm(invitation.id, invitation.email)}
                          aria-label={`Cancel invitation for ${invitation.email}`}
                        >
                          <XCircle className="h-4 w-4" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Invite Modal */}
      {showInviteModal && (
        <InviteMemberModal
          open={showInviteModal}
          onClose={() => setShowInviteModal(false)}
          onSuccess={() => {
            setShowInviteModal(false)
            fetchTeamData()
          }}
        />
      )}
    </div>
  )
}
