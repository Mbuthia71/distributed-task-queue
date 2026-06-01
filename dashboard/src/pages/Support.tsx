import React, { useState, useEffect } from 'react';
import { Plus, MessageSquare, Clock, AlertCircle, CheckCircle, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface Ticket {
  id: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  created_at: string;
  updated_at: string;
}

interface Message {
  id: string;
  ticket_id: string;
  user_id: string;
  message: string;
  is_internal: boolean;
  created_at: string;
}

export default function Support() {
  const { org } = useAuth();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [filterStatus, setFilterStatus] = useState('all');

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'general',
    priority: 'medium',
  });

  const [messageText, setMessageText] = useState('');

  useEffect(() => {
    fetchTickets();
  }, [filterStatus]);

  const fetchTickets = async () => {
    setLoading(true);
    try {
      const url = filterStatus === 'all' 
        ? '/support/tickets' 
        : `/support/tickets?status=${filterStatus}`;
      const response = await fetch(`http://localhost:8080${url}`, {
        credentials: 'include',
      });
      const data = await response.json();
      setTickets(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to fetch tickets:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchMessages = async (ticketId: string) => {
    try {
      const response = await fetch(`https://api.savannahcloud.com/support/tickets/${ticketId}/messages`, {
        credentials: 'include',
      });
      const data = await response.json();
      setMessages(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to fetch messages:', error);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch('https://api.savannahcloud.com/support/tickets', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const newTicket = await response.json();
      setTickets([newTicket, ...tickets]);
      setFormData({ title: '', description: '', category: 'general', priority: 'medium' });
      setShowCreateModal(false);
    } catch (error) {
      console.error('Failed to create ticket:', error);
    }
  };

  const handleSelectTicket = (ticket: Ticket) => {
    setSelectedTicket(ticket);
    fetchMessages(ticket.id);
  };

  const handleAddMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !messageText.trim()) return;

    try {
      const response = await fetch(`https://api.savannahcloud.com/support/tickets/${selectedTicket.id}/messages`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: messageText, is_internal: false }),
      });
      const newMessage = await response.json();
      setMessages([...messages, newMessage]);
      setMessageText('');
    } catch (error) {
      console.error('Failed to add message:', error);
    }
  };

  const handleUpdateStatus = async (ticketId: string, newStatus: string) => {
    try {
      await fetch(`https://api.savannahcloud.com/support/tickets/${ticketId}/status`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      setTickets(tickets.map(t => t.id === ticketId ? { ...t, status: newStatus } : t));
      if (selectedTicket?.id === ticketId) {
        setSelectedTicket({ ...selectedTicket, status: newStatus });
      }
    } catch (error) {
      console.error('Failed to update status:', error);
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'critical':
        return 'bg-accent-bg text-accent';
      case 'high':
        return 'bg-orange-100 text-orange-700';
      case 'medium':
        return 'bg-yellow-100 text-yellow-700';
      default:
        return 'bg-surface text-ink-secondary';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'open':
        return <AlertCircle className="w-4 h-4" />;
      case 'in_progress':
        return <Clock className="w-4 h-4" />;
      case 'resolved':
        return <CheckCircle className="w-4 h-4" />;
      default:
        return null;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'open':
        return 'text-accent';
      case 'in_progress':
        return 'text-yellow-600';
      case 'resolved':
        return 'text-green-600';
      default:
        return 'text-ink-tertiary';
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Header */}
      <div className="border-b border-border bg-surface">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold text-ink">Support Center</h1>
              <p className="text-ink-tertiary mt-2">Manage your support tickets and get help</p>
            </div>
            <button
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-2 bg-accent hover:bg-accent-light text-white px-4 py-2 rounded-lg transition"
            >
              <Plus className="w-5 h-5" />
              New Ticket
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Tickets List */}
          <div className="lg:col-span-1">
            <div className="bg-surface rounded-lg border border-border shadow-card">
              <div className="p-4 border-b border-border">
                <h2 className="text-lg font-semibold text-ink">Tickets</h2>
              </div>

              {/* Filter Tabs */}
              <div className="flex border-b border-border">
                {['all', 'open', 'in_progress', 'resolved'].map((status) => (
                  <button
                    key={status}
                    onClick={() => setFilterStatus(status)}
                    className={`flex-1 px-4 py-3 text-sm font-medium transition ${
                      filterStatus === status
                        ? 'border-b-2 border-accent text-accent'
                        : 'text-ink-tertiary hover:text-ink-secondary'
                    }`}
                  >
                    {status.charAt(0).toUpperCase() + status.slice(1).replace('_', ' ')}
                  </button>
                ))}
              </div>

              {/* Tickets */}
              <div className="divide-y divide-border max-h-96 overflow-y-auto">
                {loading ? (
                  <div className="p-4 text-center text-ink-tertiary">Loading...</div>
                ) : tickets.length === 0 ? (
                  <div className="p-4 text-center text-ink-tertiary">No tickets</div>
                ) : (
                  tickets.map((ticket) => (
                    <button
                      key={ticket.id}
                      onClick={() => handleSelectTicket(ticket)}
                      className={`w-full p-4 text-left transition ${
                        selectedTicket?.id === ticket.id
                          ? 'bg-surface-raised border-l-2 border-accent'
                          : 'hover:bg-surface-raised'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <h3 className="font-medium text-ink truncate">{ticket.title}</h3>
                          <p className="text-sm text-ink-tertiary mt-1">#{ticket.id.slice(0, 8)}</p>
                        </div>
                        <div className={`flex-shrink-0 ${getStatusColor(ticket.status)}`}>
                          {getStatusIcon(ticket.status)}
                        </div>
                      </div>
                      <div className="flex gap-2 mt-2">
                        <span className={`text-xs px-2 py-1 rounded ${getPriorityColor(ticket.priority)}`}>
                          {ticket.priority}
                        </span>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Ticket Details */}
          <div className="lg:col-span-2">
            {selectedTicket ? (
              <div className="bg-surface rounded-lg border border-border shadow-card">
                {/* Ticket Header */}
                <div className="p-6 border-b border-border">
                  <div className="flex justify-between items-start gap-4">
                    <div>
                      <h2 className="text-2xl font-bold text-ink">{selectedTicket.title}</h2>
                      <p className="text-ink-tertiary mt-2">#{selectedTicket.id.slice(0, 8)}</p>
                    </div>
                    <button
                      onClick={() => setSelectedTicket(null)}
                      className="text-ink-tertiary hover:text-ink-secondary"
                    >
                      <X className="w-6 h-6" />
                    </button>
                  </div>

                  <div className="flex gap-3 mt-4">
                    <span className={`text-sm px-3 py-1 rounded ${getPriorityColor(selectedTicket.priority)}`}>
                      {selectedTicket.priority}
                    </span>
                    <span className={`text-sm px-3 py-1 rounded flex items-center gap-2 ${
                      selectedTicket.status === 'open' ? 'bg-accent-bg text-accent' :
                      selectedTicket.status === 'in_progress' ? 'bg-yellow-100 text-yellow-700' :
                      'bg-green-100 text-green-700'
                    }`}>
                      {getStatusIcon(selectedTicket.status)}
                      {selectedTicket.status.replace('_', ' ')}
                    </span>
                  </div>
                </div>

                {/* Ticket Description */}
                <div className="p-6 border-b border-border">
                  <h3 className="text-sm font-semibold text-ink-secondary mb-2">Description</h3>
                  <p className="text-ink-secondary">{selectedTicket.description}</p>
                </div>

                {/* Status Update */}
                <div className="p-6 border-b border-border">
                  <h3 className="text-sm font-semibold text-ink-secondary mb-3">Update Status</h3>
                  <div className="flex gap-2">
                    {['open', 'in_progress', 'resolved'].map((status) => (
                      <button
                        key={status}
                        onClick={() => handleUpdateStatus(selectedTicket.id, status)}
                        className={`px-3 py-2 rounded text-sm font-medium transition ${
                          selectedTicket.status === status
                            ? 'bg-accent text-white'
                            : 'bg-surface-raised text-ink-secondary hover:bg-border'
                        }`}
                      >
                        {status.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Messages */}
                <div className="p-6 border-b border-border">
                  <h3 className="text-sm font-semibold text-ink-secondary mb-4 flex items-center gap-2">
                    <MessageSquare className="w-4 h-4" />
                    Messages
                  </h3>
                  <div className="space-y-4 max-h-64 overflow-y-auto mb-4">
                    {messages.map((msg) => (
                      <div key={msg.id} className="bg-surface-raised rounded p-3 border border-border">
                        <p className="text-sm text-ink-secondary">{msg.message}</p>
                        <p className="text-xs text-ink-tertiary mt-2">
                          {new Date(msg.created_at).toLocaleString()}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Add Message */}
                  <form onSubmit={handleAddMessage} className="flex gap-2">
                    <input
                      type="text"
                      value={messageText}
                      onChange={(e) => setMessageText(e.target.value)}
                      placeholder="Add a message..."
                      className="flex-1 bg-surface-raised border border-border rounded px-3 py-2 text-ink placeholder-ink-tertiary focus:outline-none focus:border-accent"
                    />
                    <button
                      type="submit"
                      className="bg-accent hover:bg-accent-light text-white px-4 py-2 rounded transition"
                    >
                      Send
                    </button>
                  </form>
                </div>
              </div>
            ) : (
              <div className="bg-surface rounded-lg border border-border shadow-card p-12 text-center">
                <MessageSquare className="w-12 h-12 text-ink-tertiary mx-auto mb-4" />
                <p className="text-ink-tertiary">Select a ticket to view details</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Create Ticket Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-surface rounded-lg border border-border shadow-card w-full max-w-md p-6">
            <h2 className="text-2xl font-bold text-ink mb-4">Create Support Ticket</h2>
            <form onSubmit={handleCreateTicket} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-ink-secondary mb-2">Title</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full bg-surface-raised border border-border rounded px-3 py-2 text-ink placeholder-ink-tertiary focus:outline-none focus:border-accent"
                  placeholder="Brief title of your issue"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-ink-secondary mb-2">Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full bg-surface-raised border border-border rounded px-3 py-2 text-ink placeholder-ink-tertiary focus:outline-none focus:border-accent h-32"
                  placeholder="Describe your issue in detail"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-ink-secondary mb-2">Category</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full bg-surface-raised border border-border rounded px-3 py-2 text-ink focus:outline-none focus:border-accent"
                  >
                    <option value="general">General</option>
                    <option value="billing">Billing</option>
                    <option value="technical">Technical</option>
                    <option value="feature">Feature Request</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-ink-secondary mb-2">Priority</label>
                  <select
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                    className="w-full bg-surface-raised border border-border rounded px-3 py-2 text-ink focus:outline-none focus:border-accent"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 bg-surface-raised hover:bg-border text-ink-secondary px-4 py-2 rounded transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-accent hover:bg-accent-light text-white px-4 py-2 rounded transition"
                >
                  Create Ticket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
