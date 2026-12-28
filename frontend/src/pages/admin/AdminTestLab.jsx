import { useState, useEffect, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Link } from 'react-router-dom';
import { Activity, Camera, CheckCircle, ExternalLink, FlaskConical, Mail, Plane, QrCode, Radio, RefreshCw, ScrollText, Send, Server, Trash2 } from 'lucide-react';
import Page, { Block } from '../../components/admin/Page';
import api, { guestService, testLabService, weatherService, tableService, settingService } from '../../services/api';
import { labelCase, notifyError, Button, SegmentedControl } from '@okjt/ui';
import { AdminHealthPanel, AdminPageHero, EmptyState, AdminTextarea, AdminInput, useAdminAction } from '@okjt/dashboard';

const LIVE_TYPE_OPTIONS = ['normal', 'important', 'alert'].map((t) => ({
  value: t,
  label: t.charAt(0).toUpperCase() + t.slice(1),
}));

const SECTIONS = [
  { id: 'health', label: 'API Status', icon: Activity, description: 'Health of the API and its services' },
  { id: 'simulate', label: 'Simulations', icon: Radio, description: 'Live updates and polaroids' },
  { id: 'apis', label: 'API Endpoints', icon: Server, description: 'Weather, seating and settings' },
  { id: 'messaging', label: 'Email & Notifications', icon: Mail, description: 'Test emails and flight alerts' },
  { id: 'codes', label: 'Codes & QR', icon: QrCode, description: 'Generate and verify RSVP codes' },
  { id: 'log', label: 'Activity Log', icon: ScrollText, description: 'What you ran, and what came back' },
];

const FLIGHT_TESTS = [
  { type: 'delayed', label: 'Delayed by 45 minutes' },
  { type: 'cancelled', label: 'Cancelled' },
  { type: 'gate_change', label: 'Gate change' },
  { type: 'diverted', label: 'Diverted' },
  { type: 'status_change', label: 'Landed' },
];

export default function AdminTestLab() {
  const [section, setSection] = useState('health');
  const [testEmail, setTestEmail] = useState('');
  const [testCode, setTestCode] = useState('TEST-CODE-123');
  const [loading, setLoading] = useState(false);
  const [logs, setLogs] = useState([]);

  // Simulation states
  const [liveMsg, setLiveMsg] = useState('');
  const [liveType, setLiveType] = useState('normal');
  const [polaroidCaption, setPolaroidCaption] = useState('');
  const [polaroidLocation, setPolaroidLocation] = useState('');

  // API test states
  const [weatherResult, setWeatherResult] = useState(null);
  const [seatingResult, setSeatingResult] = useState(null);
  const [settingsResult, setSettingsResult] = useState(null);

  // API Health states
  const [health, setHealth] = useState(null);
  const [healthLoading, setHealthLoading] = useState(true); // the check runs on mount
  const fetchedHealthRef = useRef(false);

  const addLog = (message, type = 'info') => {
    setLogs(prev => [{ id: Date.now(), message, type }, ...prev].slice(0, 50));
  };

  // --- API Health Check ---
  const readHealth = async () => {
    try {
      const res = await testLabService.healthCheck();
      if (!res.data?.checks) throw new Error('No health data returned');
      setHealth(res.data);
      const failed = Object.entries(res.data.checks).filter(([, v]) => v.status === 'error');
      if (failed.length === 0) addLog('All services healthy', 'success');
      else failed.forEach(([name, check]) => addLog(`${check.label || name}: ${check.message}`, 'error'));
    } catch (err) {
      addLog(`Health check failed: ${err.message}`, 'error');
    }
    setHealthLoading(false);
  };
  const runHealthCheck = () => {
    setHealthLoading(true);
    addLog('Running API health check...', 'info');
    return readHealth();
  };

  // Once, when the page opens (React may run effects twice in development).
  useEffect(() => {
    if (fetchedHealthRef.current) return;
    fetchedHealthRef.current = true;
    readHealth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Simulate Live Update ---
  // Test Lab results go to its log panel, not toasts.
  const logFailure = (err) => addLog(`Failed: ${err.response?.data?.message || err.message}`, 'error');
  const simulateLiveUpdate = useAdminAction(() => testLabService.simulateLiveUpdate({ message: liveMsg, type: liveType }), {
    key: () => 'live',
    error: false,
    onSuccess: () => { addLog('Live update posted! Check Programme page.', 'success'); setLiveMsg(''); },
    onError: logFailure,
  });
  const handleSimulateLiveUpdate = async () => {
    if (!liveMsg.trim()) return notifyError('Enter a message');
    setLoading(true);
    addLog(`Posting live update: "${liveMsg}"`, 'info');
    await simulateLiveUpdate.run();
    setLoading(false);
  };

  // --- Simulate Polaroid ---
  const simulatePolaroid = useAdminAction(() => testLabService.simulatePolaroid({
    note: polaroidCaption || 'Test polaroid from admin',
    location: polaroidLocation || 'Test Lab',
  }), {
    key: () => 'polaroid',
    error: false,
    onSuccess: () => {
      addLog('Polaroid simulated! Check Programme page.', 'success');
      setPolaroidCaption('');
      setPolaroidLocation('');
    },
    onError: logFailure,
  });
  const handleSimulatePolaroid = async () => {
    setLoading(true);
    addLog('Simulating polaroid image...', 'info');
    await simulatePolaroid.run();
    setLoading(false);
  };

  // --- Email Test ---
  const handleSendTestEmail = async (type) => {
    if (!testEmail) return notifyError('Enter an email');
    setLoading(true);
    addLog(`Sending ${type} to ${testEmail}...`, 'info');
    try {
      await api.post('/test/email', { email: testEmail, type });
      addLog(`${type} email sent!`, 'success');
    } catch (err) {
      addLog(`Failed: ${err.response?.data?.message || err.message}`, 'error');
    }
    setLoading(false);
  };

  // --- Flight Notification Test ---
  const handleSendTestFlightNotification = async (type) => {
    if (!testEmail) return notifyError('Enter an email in the Email System card first');
    setLoading(true);
    addLog(`Sending test flight notification (${type}) to ${testEmail}...`, 'info');
    try {
      await api.post('/test/flight-notification', { email: testEmail, type });
      addLog(`Flight notification (${type}) sent! Check your inbox.`, 'success');
    } catch (err) {
      addLog(`Failed: ${err.response?.data?.message || err.message}`, 'error');
    }
    setLoading(false);
  };

  // --- Code Verify ---
  const handleVerifyCode = async () => {
    if (!testCode) return;
    setLoading(true);
    addLog(`Verifying code: ${testCode}...`, 'info');
    try {
      const res = await guestService.getByCode(testCode);
      addLog(`Valid! Guest: ${res.data.name} (${res.data.rsvp_status})`, 'success');
    } catch (err) {
      addLog(`Failed: ${err.response?.status === 404 ? 'Code not found' : err.message}`, 'error');
    }
    setLoading(false);
  };

  const generateRandomCode = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 8; i++) result += chars.charAt(Math.floor(Math.random() * chars.length));
    setTestCode(result);
    addLog(`Generated code: ${result}`, 'info');
  };

  // --- Test Weather API ---
  const handleTestWeather = async () => {
    setLoading(true);
    addLog('Fetching weather forecast...', 'info');
    try {
      const res = await weatherService.getForecast();
      setWeatherResult(res.data);
      addLog(`Weather loaded: ${res.data?.daily?.time?.length || 0} days`, 'success');
    } catch (err) {
      addLog(`Weather failed: ${err.response?.data?.message || err.message}`, 'error');
    }
    setLoading(false);
  };

  // --- Test Seating API ---
  const handleTestSeating = async () => {
    setLoading(true);
    addLog('Fetching public seating chart...', 'info');
    try {
      const res = await tableService.getPublic();
      const tables = res.data || [];
      setSeatingResult(tables);
      addLog(`Seating loaded: ${tables.length} tables`, 'success');
    } catch (err) {
      addLog(`Seating failed: ${err.response?.data?.message || err.message}`, 'error');
    }
    setLoading(false);
  };

  // --- Test Settings API ---
  const handleTestSettings = async () => {
    setLoading(true);
    addLog('Fetching venue settings...', 'info');
    try {
      const res = await settingService.getAll();
      setSettingsResult(res.data);
      addLog(res.data?.venue_lat && res.data?.venue_lng ? `Settings loaded: ${res.data.venue_lat}, ${res.data.venue_lng}` : 'Settings loaded. The venue isn’t on the map yet.', 'success');
    } catch (err) {
      addLog(`Settings failed: ${err.response?.data?.message || err.message}`, 'error');
    }
    setLoading(false);
  };

  return (
    <Page
      card={section === 'health' ? false : {
        title: labelCase(SECTIONS.find((s) => s.id === section).label),
        description: SECTIONS.find((s) => s.id === section).description,
        // What the last test said.
        footer: section !== 'log' && logs[0] && (
          <p role="status" className={`text-sm ${LOG_TONES[logs[0].type] || 'text-tone-500'}`}>{logs[0].message}</p>
        ),
      }}
      actions={[
        {
          id: 'health-check',
          label: healthLoading ? 'Checking...' : 'Run Health Check',
          icon: Activity,
          variant: 'secondary',
          onClick: runHealthCheck,
          disabled: healthLoading,
        },
        { id: 'clear-logs', readOnly: true, label: 'Clear Logs', icon: Trash2, variant: 'danger', onClick: () => setLogs([]), hidden: section !== 'log' || logs.length === 0 },
      ]}
      panel={{
        id: 'test-lab',
        title: 'Test Areas',
        icon: FlaskConical,
        items: SECTIONS.map((s) => (s.id === 'log' ? { ...s, count: logs.length || undefined } : s)),
        activeId: section,
        onChange: setSection,
      }}
      hero={
        <AdminPageHero
          title="Test Lab"
          description="Check that everything works"
          breadcrumb="Test Lab"
        />
      }
    >
      {section === 'health' && (
        <AdminHealthPanel
          title="API Status"
          report={health}
          running={healthLoading}
          countsTitle="Entity Counts"
        />
      )}

      {section === 'simulate' && (
        <>
          <Block title="Live Update">
            <div className="space-y-4">
              <AdminTextarea label="Message" rows={3} value={liveMsg} onChange={(e) => setLiveMsg(e.target.value)} placeholder="e.g. Ceremony starting in 5 minutes!" />
              <SegmentedControl aria-label="Live update type" className="gap-2" options={LIVE_TYPE_OPTIONS} value={liveType} onChange={setLiveType} />
              <Button edit icon={Radio} onClick={handleSimulateLiveUpdate} disabled={loading || !liveMsg.trim()}>Post it</Button>
              <p className="text-sm text-tone-500">Guests see it on the programme page.</p>
            </div>
          </Block>
          <Block title="Polaroid">
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 @xl:grid-cols-2">
                <AdminInput label="Caption" value={polaroidCaption} onChange={(e) => setPolaroidCaption(e.target.value)} placeholder="First dance moments" />
                <AdminInput label="Location" value={polaroidLocation} onChange={(e) => setPolaroidLocation(e.target.value)} placeholder="Main Hall" />
              </div>
              <Button edit icon={Camera} onClick={handleSimulatePolaroid} disabled={loading}>Add it</Button>
              <p className="text-sm text-tone-500">Adds a placeholder to the digital invitation page.</p>
            </div>
          </Block>
        </>
      )}

      {section === 'apis' && (
        <>
          <ApiTest title="Weather" text="The forecast for the venue, from Open-Meteo." onRun={handleTestWeather} disabled={loading}
            result={weatherResult && [
              ['Place', weatherResult.location || 'Venue'],
              ['Forecast', `${weatherResult.daily?.time?.length || 0} days`],
              ['Now', weatherResult.current && `${weatherResult.current.temperature}°C`],
            ]} />
          <ApiTest title="Seating" text="The seating chart guests can see." onRun={handleTestSeating} disabled={loading}
            result={seatingResult && [
              ['Tables', String(seatingResult.length)],
              ...seatingResult.slice(0, 3).map((t) => [t.name, `${t.guests?.length || 0} guests`]),
            ]} />
          <ApiTest title="Settings" text="The venue’s place on the map." onRun={handleTestSettings} disabled={loading}
            result={settingsResult && [
              ['Latitude', settingsResult.venue_lat || 'Not set'],
              ['Longitude', settingsResult.venue_lng || 'Not set'],
            ]} />
          <Block title="Pages to Look At">
            <div className="flex flex-wrap gap-3">
              <Button as={Link} to="/invitation/LO2J85UX" target="_blank" icon={ExternalLink}>Digital invitation</Button>
              <Button as={Link} to="/programme" target="_blank" icon={ExternalLink}>Programme page</Button>
            </div>
          </Block>
        </>
      )}

      {section === 'messaging' && (
        <>
          <Block>
            <AdminInput label="Send tests to" type="email" value={testEmail} onChange={(e) => setTestEmail(e.target.value)} placeholder="guest@example.com" />
          </Block>
          <Block title="Emails to Guests">
            <div className="flex flex-wrap gap-3">
              <Button icon={Send} onClick={() => handleSendTestEmail('invitation')} disabled={loading}>Invitation</Button>
              <Button icon={CheckCircle} onClick={() => handleSendTestEmail('rsvp_confirmation')} disabled={loading}>Confirmation</Button>
            </div>
          </Block>
          <Block title="Flight Notifications">
            <div className="flex flex-wrap gap-3">
              {FLIGHT_TESTS.map(({ type, label }) => (
                <Button key={type} icon={Plane} onClick={() => handleSendTestFlightNotification(type)} disabled={loading || !testEmail}>{label}</Button>
              ))}
            </div>
            {!testEmail && <p className="mt-3 text-sm text-tone-500">Enter an email address above first.</p>}
          </Block>
        </>
      )}

      {section === 'codes' && (
        <div className="mx-auto max-w-sm space-y-4">
          <div className="flex items-end gap-2">
            <div className="flex-1"><AdminInput label="RSVP code" value={testCode} onChange={(e) => setTestCode(e.target.value.toUpperCase())} className="font-mono" /></div>
            <Button size="icon" icon={RefreshCw} aria-label="Generate a random code" title="Generate a random code" onClick={generateRandomCode} />
          </div>
          <div className="flex justify-center rounded-xl border border-tone-200 bg-white p-4">
            <QRCodeSVG value={testCode || ' '} size={144} title={`QR code for ${testCode}`} />
          </div>
          <Button edit icon={CheckCircle} fullWidth onClick={handleVerifyCode} disabled={loading}>Check this code</Button>
        </div>
      )}

      {section === 'log' && (logs.length === 0 ? (
        <EmptyState icon={ScrollText} message="Nothing yet. What you run on the other parts is listed here." />
      ) : (
        <ul className="divide-y divide-tone-100 text-sm">
          {logs.map((log, i) => (
            <li key={`${log.id}-${i}`} className="flex gap-4 py-2.5">
              <span className="shrink-0 tabular-nums text-tone-500">{new Date(log.id).toLocaleTimeString('en-GB')}</span>
              <span className={LOG_TONES[log.type] || 'text-body'}>{log.message}</span>
            </li>
          ))}
        </ul>
      ))}
    </Page>
  );
}

const LOG_TONES = { error: 'text-red-600', success: 'text-positive' };

/** One endpoint to try, with what it answered. */
function ApiTest({ title, text, onRun, disabled, result }) {
  return (
    <Block title={title} actions={<Button size="sm" onClick={onRun} disabled={disabled}>Test it</Button>}>
      <p className="text-sm text-tone-500">{text}</p>
      {result && (
        <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-sm @xl:grid-cols-4">
          {result.filter(([, value]) => value).map(([label, value]) => (
            <div key={label}><dt className="text-tone-500">{label}</dt><dd className="m-0 font-semibold text-ink">{value}</dd></div>
          ))}
        </dl>
      )}
    </Block>
  );
}
