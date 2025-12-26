import { useState, useEffect, useRef } from 'react';
import { Wifi, WifiOff, Send, Trash2, Activity, Radio } from 'lucide-react';

function JSONDisplay({ content }: { content: string }) {
  try {
    const parsed = JSON.parse(content);
    return <span dangerouslySetInnerHTML={{ __html: syntaxHighlight(parsed) }} />;
  } catch {
    return <span>{content}</span>;
  }
}

function syntaxHighlight(json: unknown) {
  let jsonStr = typeof json !== 'string' ? JSON.stringify(json, null, 2) : json;
  jsonStr = jsonStr.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return jsonStr.replace(
    /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g,
    (match) => {
      let cls = 'text-blue-600';
      if (/^"/.test(match)) cls = /:$/.test(match) ? 'text-emerald-600 font-semibold' : 'text-amber-600';
      else if (/true|false/.test(match)) cls = 'text-purple-600';
      else if (/null/.test(match)) cls = 'text-gray-500';
      return `<span class="${cls}">${match}</span>`;
    }
  );
}

interface Message {
  type: 'info' | 'success' | 'error' | 'received' | 'sent';
  content: string;
  event?: string;
  timestamp: string;
}

export default function App() {
  const [socketUrl, setSocketUrl] = useState('ws://localhost:9092');
  const [userId, setUserId] = useState('9d7ba0f688d94efa9ec2af4c79923705');
  const [channel, setChannel] = useState('upload');
  const [isConnected, setIsConnected] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [customMessage, setCustomMessage] = useState('');
  const [eventName, setEventName] = useState('message');

  const socketRef = useRef<WebSocket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(scrollToBottom, [messages]);

  const addMessage = (type: Message['type'], content: string, event = '') => {
    setMessages((prev) => [
      ...prev,
      { type, content, event, timestamp: new Date().toLocaleTimeString() }
    ]);
  };

  const connectSocket = () => {
    if (socketRef.current) socketRef.current.close();

    let wsUrl = socketUrl
      .replace('http://', 'ws://')
      .replace('https://', 'wss://');

    const url = `${wsUrl}/socket.io/?recipientId=${userId}&EIO=4&transport=websocket`;
    addMessage('info', `Connecting to: ${url}`);

    const socket = new WebSocket(url);
    
    socket.onopen = () => {
      setIsConnected(true);
      addMessage('success', 'Connected');

      // socket.io connect
      socket.send('40');

      // JOIN DYNAMIC
      if (channel?.trim()) {
        socket.send(
          `42${JSON.stringify([
            'join-type',
            channel.trim()
          ])}`
        );

        addMessage(
          'info',
          userId
            ? `Joined room: ws:${userId}:${channel}`
            : `Joined room: ws:type:${channel}`
        );
      }
    };






    socket.onmessage = (event) => {
      const data = event.data;

      if (data === '2') {
        socket.send('3');
        return;
      }

      if (data.startsWith('42')) {
        try {
          const [evt, payloadRaw] = JSON.parse(data.slice(2));
          let payload = payloadRaw;
          if (typeof payload === 'string') {
            try {
              payload = JSON.parse(payload);
            } catch {}
          }
          addMessage('received', JSON.stringify(payload, null, 2), evt);
        } catch {
          addMessage('received', data);
        }
      }
    };

    socket.onerror = () => addMessage('error', 'WebSocket error');
    socket.onclose = (e) => {
      setIsConnected(false);
      addMessage('error', `Disconnected (${e.code})`);
    };

    socketRef.current = socket;
  };

  const disconnectSocket = () => {
    socketRef.current?.close();
    socketRef.current = null;
    setIsConnected(false);
    addMessage('info', 'Disconnected manually');
  };

  const sendMessage = () => {
    if (!socketRef.current || !customMessage.trim()) return;

    let data;
    try {
      data = JSON.parse(customMessage);
    } catch {
      data = customMessage;
    }

    const payload = {
      recipientId: userId,
      channel: channel || null,
      data
    };

    socketRef.current.send(
      `42${JSON.stringify([eventName, payload])}`
    );

    addMessage('sent', JSON.stringify(payload, null, 2), eventName);
    setCustomMessage('');
  };

  useEffect(() => {
    return () => socketRef.current?.close();
  }, []);

  const getMessageStyles = (type: Message['type']) => {
    const styles = {
      info: 'bg-blue-50 border-blue-200',
      success: 'bg-emerald-50 border-emerald-200',
      error: 'bg-rose-50 border-rose-200',
      received: 'bg-slate-50 border-slate-200',
      sent: 'bg-amber-50 border-amber-200'
    };
    return styles[type];
  };

  const getMessageHeaderStyles = (type: Message['type']) => {
    const styles = {
      info: 'text-blue-700',
      success: 'text-emerald-700',
      error: 'text-rose-700',
      received: 'text-slate-700',
      sent: 'text-amber-700'
    };
    return styles[type];
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="bg-white rounded-2xl shadow-xl overflow-hidden">

          <div className="bg-gradient-to-r from-slate-800 to-slate-700 px-8 py-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-white/10 p-3 rounded-xl backdrop-blur-sm">
                  <Radio className="text-white" size={28} />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-white">Socket.IO Test Client</h1>
                  <p className="text-slate-300 text-sm">Real-time WebSocket testing tool</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {isConnected ? (
                  <div className="flex items-center gap-2 bg-emerald-500/20 px-4 py-2 rounded-lg backdrop-blur-sm">
                    <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse"></div>
                    <span className="text-emerald-100 text-sm font-medium">Connected</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 bg-slate-600/50 px-4 py-2 rounded-lg backdrop-blur-sm">
                    <div className="w-2 h-2 bg-slate-400 rounded-full"></div>
                    <span className="text-slate-300 text-sm font-medium">Disconnected</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-3 gap-6 p-8">

            <div className="lg:col-span-1 space-y-6">

              <div className="bg-slate-50 rounded-xl p-6 border border-slate-200">
                <h2 className="text-lg font-semibold text-slate-800 mb-4 flex items-center gap-2">
                  <Activity size={20} className="text-slate-600" />
                  Connection Settings
                </h2>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Server URL</label>
                    <input
                      type="text"
                      value={socketUrl}
                      onChange={(e) => setSocketUrl(e.target.value)}
                      disabled={isConnected}
                      placeholder="ws://localhost:8096"
                      className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-400 focus:border-transparent disabled:bg-slate-100 disabled:text-slate-500 transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">User ID</label>
                    <input
                      type="text"
                      value={userId}
                      onChange={(e) => setUserId(e.target.value)}
                      disabled={isConnected}
                      placeholder="User ID"
                      className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-400 focus:border-transparent disabled:bg-slate-100 disabled:text-slate-500 transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Channel (Optional)</label>
                    <input
                      type="text"
                      value={channel}
                      onChange={(e) => setChannel(e.target.value)}
                      disabled={isConnected}
                      placeholder="upload"
                      className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-400 focus:border-transparent disabled:bg-slate-100 disabled:text-slate-500 transition-all"
                    />
                  </div>

                  {!isConnected ? (
                    <button
                      onClick={connectSocket}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-medium py-3 px-4 rounded-lg transition-colors flex items-center justify-center gap-2 shadow-sm"
                    >
                      <Wifi size={18} />
                      Connect
                    </button>
                  ) : (
                    <button
                      onClick={disconnectSocket}
                      className="w-full bg-rose-600 hover:bg-rose-700 text-white font-medium py-3 px-4 rounded-lg transition-colors flex items-center justify-center gap-2 shadow-sm"
                    >
                      <WifiOff size={18} />
                      Disconnect
                    </button>
                  )}
                </div>
              </div>

              {isConnected && (
                <div className="bg-slate-50 rounded-xl p-6 border border-slate-200">
                  <h2 className="text-lg font-semibold text-slate-800 mb-4 flex items-center gap-2">
                    <Send size={20} className="text-slate-600" />
                    Send Message
                  </h2>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">Event Name</label>
                      <input
                        type="text"
                        value={eventName}
                        onChange={(e) => setEventName(e.target.value)}
                        placeholder="message"
                        className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-400 focus:border-transparent transition-all"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">Message Payload</label>
                      <textarea
                        rows={4}
                        value={customMessage}
                        onChange={(e) => setCustomMessage(e.target.value)}
                        placeholder='{"message": "hello"}'
                        className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-400 focus:border-transparent font-mono text-sm transition-all"
                      />
                    </div>

                    <button
                      onClick={sendMessage}
                      disabled={!customMessage.trim()}
                      className="w-full bg-slate-800 hover:bg-slate-900 text-white font-medium py-3 px-4 rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
                    >
                      <Send size={18} />
                      Send Message
                    </button>
                  </div>
                </div>
              )}

              <div className="bg-gradient-to-br from-slate-50 to-slate-100 rounded-xl p-6 border border-slate-200">
                <h3 className="text-sm font-semibold text-slate-700 mb-3">Connection Info</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-600">User:</span>
                    <span className="text-slate-900 font-mono text-xs">{userId.slice(0, 8)}...</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Channel:</span>
                    <span className="text-slate-900 font-medium">{channel || '(none)'}</span>
                  </div>
                  <div className="flex justify-between items-start">
                    <span className="text-slate-600">Room:</span>
                    <span className="text-slate-900 font-mono text-xs text-right max-w-[200px] break-all">
                      {channel ? `channel:${channel}:user:${userId}` : `ws:${userId}`}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-2">
              <div className="bg-slate-50 rounded-xl border border-slate-200 overflow-hidden h-[calc(100vh-200px)]">
                <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-semibold text-slate-800">Messages</h2>
                    <span className="bg-slate-200 text-slate-700 text-xs font-medium px-2.5 py-1 rounded-full">
                      {messages.length}
                    </span>
                  </div>
                  <button
                    onClick={() => setMessages([])}
                    className="text-slate-600 hover:text-slate-800 hover:bg-slate-100 px-3 py-2 rounded-lg transition-colors flex items-center gap-2 text-sm font-medium"
                  >
                    <Trash2 size={16} />
                    Clear
                  </button>
                </div>

                <div className="overflow-y-auto h-[calc(100%-64px)] p-4 space-y-3">
                  {messages.length === 0 ? (
                    <div className="flex items-center justify-center h-full text-slate-400">
                      <div className="text-center">
                        <Activity size={48} className="mx-auto mb-3 opacity-30" />
                        <p className="text-sm">No messages yet</p>
                        <p className="text-xs mt-1">Connect and start sending messages</p>
                      </div>
                    </div>
                  ) : (
                    messages.map((m, i) => (
                      <div
                        key={i}
                        className={`border rounded-lg overflow-hidden ${getMessageStyles(m.type)}`}
                      >
                        <div className={`px-4 py-2 border-b flex items-center justify-between ${getMessageStyles(m.type)}`}>
                          <div className="flex items-center gap-2">
                            <span className={`text-xs font-bold uppercase ${getMessageHeaderStyles(m.type)}`}>
                              {m.type}
                            </span>
                            {m.event && (
                              <>
                                <span className="text-slate-400">•</span>
                                <span className="text-xs font-medium text-slate-600">{m.event}</span>
                              </>
                            )}
                          </div>
                          <span className="text-xs text-slate-500">{m.timestamp}</span>
                        </div>
                        <pre className="p-4 text-xs font-mono overflow-x-auto bg-white/50">
                          <JSONDisplay content={m.content} />
                        </pre>
                      </div>
                    ))
                  )}
                  <div ref={messagesEndRef} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
