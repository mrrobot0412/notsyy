import React, { useEffect, useRef, useState } from 'react';
import Graph from 'graphology';
import Sigma from 'sigma';
import forceAtlas2 from 'graphology-layout-forceatlas2';
import { useNavigate } from 'react-router-dom';
import { assets } from '../../assets/assets';

// Main cluster positions (anchor points)
const CLUSTER_POSITIONS = {
  crypto: { x: -350, y: 0 },
  ethical: { x: 350, y: -100 },
  recon: { x: 350, y: 200 },
  security: { x: 0, y: 300 },
};

// NODES - 4 Clusters with hierarchy
const NODES = {
  // ============ CRYPTOGRAPHY CLUSTER (Center-Left, Purple) ============
  'crypto-foundations': { label: 'Cryptography\nFoundations', size: 22, color: '#7C3AED', type: 'main', cluster: 'crypto', x: CLUSTER_POSITIONS.crypto.x, y: CLUSTER_POSITIONS.crypto.y },
  'hash-functions': { label: 'Hash Functions', size: 16, color: '#8B5CF6', type: 'major', cluster: 'crypto', x: CLUSTER_POSITIONS.crypto.x - 120, y: CLUSTER_POSITIONS.crypto.y - 80 },
  'digital-signatures': { label: 'Digital Signatures', size: 16, color: '#A78BFA', type: 'major', cluster: 'crypto', x: CLUSTER_POSITIONS.crypto.x + 120, y: CLUSTER_POSITIONS.crypto.y - 80 },
  'diffie-hellman': { label: 'Diffie-Hellman\nKey Exchange', size: 16, color: '#C4B5FD', type: 'major', cluster: 'crypto', x: CLUSTER_POSITIONS.crypto.x, y: CLUSTER_POSITIONS.crypto.y + 100 },

  // Hash Functions Subnodes
  'integrity': { label: 'Integrity', size: 10, color: '#6366F1', type: 'sub', cluster: 'crypto', x: CLUSTER_POSITIONS.crypto.x - 180, y: CLUSTER_POSITIONS.crypto.y - 150 },
  'mac': { label: 'MAC', size: 10, color: '#6366F1', type: 'sub', cluster: 'crypto', x: CLUSTER_POSITIONS.crypto.x - 220, y: CLUSTER_POSITIONS.crypto.y - 120 },
  'mic': { label: 'MIC', size: 10, color: '#6366F1', type: 'sub', cluster: 'crypto', x: CLUSTER_POSITIONS.crypto.x - 200, y: CLUSTER_POSITIONS.crypto.y - 80 },
  'collision-resistance': { label: 'Collision\nResistance', size: 10, color: '#6366F1', type: 'sub', cluster: 'crypto', x: CLUSTER_POSITIONS.crypto.x - 160, y: CLUSTER_POSITIONS.crypto.y - 50 },

  // Digital Signatures Subnodes
  'authentication': { label: 'Authentication', size: 10, color: '#8B5CF6', type: 'sub', cluster: 'crypto', x: CLUSTER_POSITIONS.crypto.x + 180, y: CLUSTER_POSITIONS.crypto.y - 150 },
  'signature-verification': { label: 'Signature\nVerification', size: 10, color: '#8B5CF6', type: 'sub', cluster: 'crypto', x: CLUSTER_POSITIONS.crypto.x + 220, y: CLUSTER_POSITIONS.crypto.y - 110 },
  'non-repudiation': { label: 'Non-repudiation', size: 10, color: '#8B5CF6', type: 'sub', cluster: 'crypto', x: CLUSTER_POSITIONS.crypto.x + 200, y: CLUSTER_POSITIONS.crypto.y - 60 },

  // Diffie-Hellman Subnodes
  'shared-secret': { label: 'Shared Secret', size: 10, color: '#A78BFA', type: 'sub', cluster: 'crypto', x: CLUSTER_POSITIONS.crypto.x - 60, y: CLUSTER_POSITIONS.crypto.y + 180 },
  'public-key-crypto': { label: 'Public Key\nCrypto', size: 10, color: '#A78BFA', type: 'sub', cluster: 'crypto', x: CLUSTER_POSITIONS.crypto.x, y: CLUSTER_POSITIONS.crypto.y + 200 },
  'discrete-logarithm': { label: 'Discrete\nLogarithm', size: 10, color: '#A78BFA', type: 'sub', cluster: 'crypto', x: CLUSTER_POSITIONS.crypto.x + 60, y: CLUSTER_POSITIONS.crypto.y + 180 },

  // ============ ETHICAL HACKING CLUSTER (Right, Cyan) ============
  'ethical-hacking': { label: 'Ethical Hacking', size: 22, color: '#06B6D4', type: 'main', cluster: 'ethical', x: CLUSTER_POSITIONS.ethical.x, y: CLUSTER_POSITIONS.ethical.y },
  'phases': { label: 'Phases', size: 14, color: '#22D3EE', type: 'major', cluster: 'ethical', x: CLUSTER_POSITIONS.ethical.x + 140, y: CLUSTER_POSITIONS.ethical.y - 60 },
  'goals': { label: 'Goals', size: 14, color: '#22D3EE', type: 'major', cluster: 'ethical', x: CLUSTER_POSITIONS.ethical.x + 140, y: CLUSTER_POSITIONS.ethical.y + 20 },
  'tools-methods': { label: 'Tools & Methods', size: 14, color: '#22D3EE', type: 'major', cluster: 'ethical', x: CLUSTER_POSITIONS.ethical.x + 140, y: CLUSTER_POSITIONS.ethical.y + 100 },
  'permissions-ethics': { label: 'Permissions\n& Ethics', size: 14, color: '#22D3EE', type: 'major', cluster: 'ethical', x: CLUSTER_POSITIONS.ethical.x + 80, y: CLUSTER_POSITIONS.ethical.y + 160 },
  'reporting-remediation': { label: 'Reporting\n& Remediation', size: 14, color: '#22D3EE', type: 'major', cluster: 'ethical', x: CLUSTER_POSITIONS.ethical.x + 200, y: CLUSTER_POSITIONS.ethical.y + 160 },

  // Phases Subnodes
  'reconnaissance': { label: 'Reconnaissance', size: 10, color: '#67E8F9', type: 'sub', cluster: 'ethical', x: CLUSTER_POSITIONS.ethical.x + 200, y: CLUSTER_POSITIONS.ethical.y - 130 },
  'scanning-eth': { label: 'Scanning', size: 10, color: '#67E8F9', type: 'sub', cluster: 'ethical', x: CLUSTER_POSITIONS.ethical.x + 250, y: CLUSTER_POSITIONS.ethical.y - 100 },
  'gaining-access': { label: 'Gaining Access', size: 10, color: '#67E8F9', type: 'sub', cluster: 'ethical', x: CLUSTER_POSITIONS.ethical.x + 270, y: CLUSTER_POSITIONS.ethical.y - 60 },
  'maintaining-access': { label: 'Maintaining\nAccess', size: 10, color: '#67E8F9', type: 'sub', cluster: 'ethical', x: CLUSTER_POSITIONS.ethical.x + 260, y: CLUSTER_POSITIONS.ethical.y - 20 },
  'clearing-tracks': { label: 'Clearing Tracks', size: 10, color: '#67E8F9', type: 'sub', cluster: 'ethical', x: CLUSTER_POSITIONS.ethical.x + 230, y: CLUSTER_POSITIONS.ethical.y + 20 },

  // ============ RECONNAISSANCE CLUSTER (Bottom-Right, Orange) ============
  'recon-footprinting': { label: 'Reconnaissance\n& Footprinting', size: 22, color: '#F97316', type: 'main', cluster: 'recon', x: CLUSTER_POSITIONS.recon.x, y: CLUSTER_POSITIONS.recon.y },
  'info-gathering': { label: 'Information\nGathering', size: 14, color: '#FB923C', type: 'major', cluster: 'recon', x: CLUSTER_POSITIONS.recon.x + 140, y: CLUSTER_POSITIONS.recon.y - 80 },
  'dns-interrogation': { label: 'DNS\nInterrogation', size: 14, color: '#FB923C', type: 'major', cluster: 'recon', x: CLUSTER_POSITIONS.recon.x + 140, y: CLUSTER_POSITIONS.recon.y + 20 },
  'network-enumeration': { label: 'Network\nEnumeration', size: 14, color: '#FB923C', type: 'major', cluster: 'recon', x: CLUSTER_POSITIONS.recon.x + 140, y: CLUSTER_POSITIONS.recon.y + 120 },
  'scanning-recon': { label: 'Scanning', size: 14, color: '#FDBA74', type: 'major', cluster: 'recon', x: CLUSTER_POSITIONS.recon.x + 80, y: CLUSTER_POSITIONS.recon.y + 200 },
  'network-mapping': { label: 'Network\nMapping', size: 14, color: '#FDBA74', type: 'major', cluster: 'recon', x: CLUSTER_POSITIONS.recon.x + 200, y: CLUSTER_POSITIONS.recon.y + 200 },

  // Info Gathering Subnodes
  'whois': { label: 'Whois', size: 10, color: '#FED7AA', type: 'sub', cluster: 'recon', x: CLUSTER_POSITIONS.recon.x + 200, y: CLUSTER_POSITIONS.recon.y - 150 },
  'search-engines': { label: 'Search\nEngines', size: 10, color: '#FED7AA', type: 'sub', cluster: 'recon', x: CLUSTER_POSITIONS.recon.x + 240, y: CLUSTER_POSITIONS.recon.y - 130 },
  'osint': { label: 'OSINT', size: 10, color: '#FED7AA', type: 'sub', cluster: 'recon', x: CLUSTER_POSITIONS.recon.x + 260, y: CLUSTER_POSITIONS.recon.y - 100 },

  // DNS Interrogation Subnodes
  'dig-nslookup': { label: 'Dig / Nslookup', size: 10, color: '#FED7AA', type: 'sub', cluster: 'recon', x: CLUSTER_POSITIONS.recon.x + 200, y: CLUSTER_POSITIONS.recon.y - 30 },
  'zone-transfer': { label: 'Zone Transfer', size: 10, color: '#FED7AA', type: 'sub', cluster: 'recon', x: CLUSTER_POSITIONS.recon.x + 240, y: CLUSTER_POSITIONS.recon.y },
  'mail-relay-check': { label: 'Mail Relay\nCheck', size: 10, color: '#FED7AA', type: 'sub', cluster: 'recon', x: CLUSTER_POSITIONS.recon.x + 260, y: CLUSTER_POSITIONS.recon.y + 40 },

  // Scanning Subnodes
  'port-scanning': { label: 'Port Scanning', size: 10, color: '#FFEDD5', type: 'sub', cluster: 'recon', x: CLUSTER_POSITIONS.recon.x + 120, y: CLUSTER_POSITIONS.recon.y + 260 },
  'vulnerability-scanning': { label: 'Vulnerability\nScanning', size: 10, color: '#FFEDD5', type: 'sub', cluster: 'recon', x: CLUSTER_POSITIONS.recon.x + 160, y: CLUSTER_POSITIONS.recon.y + 280 },
  'service-discovery': { label: 'Service\nDiscovery', size: 10, color: '#FFEDD5', type: 'sub', cluster: 'recon', x: CLUSTER_POSITIONS.recon.x + 80, y: CLUSTER_POSITIONS.recon.y + 290 },

  // ============ SECURITY PRINCIPLES CLUSTER (Bottom-Center, Blue) ============
  'security-goals': { label: 'Security Goals\n& Principles', size: 22, color: '#3B82F6', type: 'main', cluster: 'security', x: CLUSTER_POSITIONS.security.x, y: CLUSTER_POSITIONS.security.y },
  'confidentiality': { label: 'Confidentiality', size: 12, color: '#60A5FA', type: 'major', cluster: 'security', x: CLUSTER_POSITIONS.security.x - 120, y: CLUSTER_POSITIONS.security.y - 50 },
  'integrity-sec': { label: 'Integrity', size: 12, color: '#60A5FA', type: 'major', cluster: 'security', x: CLUSTER_POSITIONS.security.x + 120, y: CLUSTER_POSITIONS.security.y - 50 },
  'availability': { label: 'Availability', size: 12, color: '#60A5FA', type: 'major', cluster: 'security', x: CLUSTER_POSITIONS.security.x - 120, y: CLUSTER_POSITIONS.security.y + 50 },
  'authentication-sec': { label: 'Authentication', size: 12, color: '#60A5FA', type: 'major', cluster: 'security', x: CLUSTER_POSITIONS.security.x + 120, y: CLUSTER_POSITIONS.security.y + 50 },
  'non-repudiation-sec': { label: 'Non-Repudiation', size: 12, color: '#60A5FA', type: 'major', cluster: 'security', x: CLUSTER_POSITIONS.security.x, y: CLUSTER_POSITIONS.security.y + 130 },
};

// EDGES - Meaningful relationships only
const EDGES = [
  // ============ CRYPTOGRAPHY CLUSTER - Direct dependencies (solid) ============
  { source: 'crypto-foundations', target: 'hash-functions', type: 'solid' },
  { source: 'crypto-foundations', target: 'digital-signatures', type: 'solid' },
  { source: 'crypto-foundations', target: 'diffie-hellman', type: 'solid' },
  { source: 'hash-functions', target: 'digital-signatures', type: 'solid' },

  // Hash subnodes (dashed - indirect)
  { source: 'hash-functions', target: 'integrity', type: 'dashed' },
  { source: 'hash-functions', target: 'mac', type: 'dashed' },
  { source: 'hash-functions', target: 'mic', type: 'dashed' },
  { source: 'hash-functions', target: 'collision-resistance', type: 'dashed' },

  // Digital Signatures subnodes
  { source: 'digital-signatures', target: 'authentication', type: 'dashed' },
  { source: 'digital-signatures', target: 'signature-verification', type: 'dashed' },
  { source: 'digital-signatures', target: 'non-repudiation', type: 'dashed' },

  // Diffie-Hellman subnodes
  { source: 'diffie-hellman', target: 'shared-secret', type: 'dashed' },
  { source: 'diffie-hellman', target: 'public-key-crypto', type: 'dashed' },
  { source: 'diffie-hellman', target: 'discrete-logarithm', type: 'dashed' },

  // ============ ETHICAL HACKING CLUSTER ============
  { source: 'ethical-hacking', target: 'phases', type: 'solid' },
  { source: 'ethical-hacking', target: 'goals', type: 'solid' },
  { source: 'ethical-hacking', target: 'tools-methods', type: 'solid' },
  { source: 'ethical-hacking', target: 'permissions-ethics', type: 'solid' },
  { source: 'ethical-hacking', target: 'reporting-remediation', type: 'solid' },

  // Phases subnodes
  { source: 'phases', target: 'reconnaissance', type: 'dashed' },
  { source: 'phases', target: 'scanning-eth', type: 'dashed' },
  { source: 'phases', target: 'gaining-access', type: 'dashed' },
  { source: 'phases', target: 'maintaining-access', type: 'dashed' },
  { source: 'phases', target: 'clearing-tracks', type: 'dashed' },

  // ============ RECONNAISSANCE CLUSTER ============
  { source: 'recon-footprinting', target: 'info-gathering', type: 'solid' },
  { source: 'recon-footprinting', target: 'dns-interrogation', type: 'solid' },
  { source: 'recon-footprinting', target: 'network-enumeration', type: 'solid' },
  { source: 'recon-footprinting', target: 'scanning-recon', type: 'solid' },
  { source: 'recon-footprinting', target: 'network-mapping', type: 'solid' },

  // Info Gathering subnodes
  { source: 'info-gathering', target: 'whois', type: 'dashed' },
  { source: 'info-gathering', target: 'search-engines', type: 'dashed' },
  { source: 'info-gathering', target: 'osint', type: 'dashed' },

  // DNS subnodes
  { source: 'dns-interrogation', target: 'dig-nslookup', type: 'dashed' },
  { source: 'dns-interrogation', target: 'zone-transfer', type: 'dashed' },
  { source: 'dns-interrogation', target: 'mail-relay-check', type: 'dashed' },

  // Scanning subnodes
  { source: 'scanning-recon', target: 'port-scanning', type: 'dashed' },
  { source: 'scanning-recon', target: 'vulnerability-scanning', type: 'dashed' },
  { source: 'scanning-recon', target: 'service-discovery', type: 'dashed' },

  // ============ SECURITY PRINCIPLES CLUSTER ============
  { source: 'security-goals', target: 'confidentiality', type: 'solid' },
  { source: 'security-goals', target: 'integrity-sec', type: 'solid' },
  { source: 'security-goals', target: 'availability', type: 'solid' },
  { source: 'security-goals', target: 'authentication-sec', type: 'solid' },
  { source: 'security-goals', target: 'non-repudiation-sec', type: 'solid' },

  // ============ CROSS-CLUSTER RELATIONSHIPS ============
  { source: 'security-goals', target: 'crypto-foundations', type: 'solid' },
  { source: 'crypto-foundations', target: 'security-goals', type: 'solid' },
  { source: 'security-goals', target: 'ethical-hacking', type: 'solid' },
  { source: 'ethical-hacking', target: 'security-goals', type: 'solid' },
  { source: 'security-goals', target: 'recon-footprinting', type: 'solid' },
  { source: 'recon-footprinting', target: 'security-goals', type: 'solid' },
  { source: 'ethical-hacking', target: 'recon-footprinting', type: 'solid' },
];

// Edge style helper
const getEdgeStyle = (type) => {
  return type === 'solid'
    ? { size: 1.5, color: '#94a3b8', opacity: 0.4 }
    : { size: 1, color: '#cbd5e1', opacity: 0.25 };
};

const KnowledgeGraph = () => {
  const containerRef = useRef(null);
  const graphRef = useRef(null);
  const rendererRef = useRef(null);
  const [hoveredEdge, setHoveredEdge] = useState(null);
  const [graphReady, setGraphReady] = useState(false);
  const [graphError, setGraphError] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!containerRef.current) return;

    try {
      const graph = new Graph();
      graphRef.current = graph;

      // Add all nodes
      Object.keys(NODES).forEach((id) => {
        const nodeData = NODES[id];
        graph.addNode(id, {
          label: nodeData.label,
          size: nodeData.size,
          color: nodeData.color,
          type: nodeData.type,
          cluster: nodeData.cluster,
          x: nodeData.x,
          y: nodeData.y,
        });
      });

      // Add edges
      EDGES.forEach((edge, idx) => {
        if (graph.hasNode(edge.source) && graph.hasNode(edge.target)) {
          const style = getEdgeStyle(edge.type);
          graph.addEdge(edge.source, edge.target, {
            size: style.size,
            color: style.color,
            type: edge.type,
            edgeIndex: idx,
          });
        }
      });

      // Apply subtle force layout for natural floating
      const sensibleSettings = forceAtlas2.inferSettings(graph);
      forceAtlas2.assign(graph, {
        iterations: 100,
        settings: {
          ...sensibleSettings,
          gravity: 0.03,
          scalingRatio: 80,
          strongGravityMode: false,
          slowDown: 4,
          adjustSizes: true,
          linLogMode: true,
          outboundAttractionDistribution: true,
          preventOverlap: true,
          nodeSpacing: 30,
          edgeWeightInfluence: 0.2,
        },
      });

      if (containerRef.current) {
        rendererRef.current = new Sigma(graph, containerRef.current, {
          minCameraRatio: 0.4,
          maxCameraRatio: 2,
          renderEdgeLabels: false,
          defaultEdgeType: 'line',
          labelDensity: 1,
          labelGridCellSize: 60,
          labelRenderedSizeThreshold: 0,
          zIndex: true,
          nodeReducer: (_, data) => {
            if (!data) {
              return { size: 12, color: '#999', label: '', type: 'circle' };
            }
            const isMain = data.type === 'main';
            const isMajor = data.type === 'major';
            return {
              ...data,
              size: data.size || 12,
              color: data.color || '#999',
              label: data.label || '',
              labelColor: '#1e293b',
              labelSize: isMain ? 13 : (isMajor ? 11 : 9),
              labelFont: 'bold sans-serif',
              type: 'circle',
              zIndex: isMain ? 2 : (isMajor ? 1 : 0),
            };
          },
          edgeReducer: (edge, data) => {
            if (!edge || !data) {
              return { size: 1, color: '#94a3b8', type: 'line' };
            }
            return {
              ...data,
              size: data.size || 1,
              color: data.color || '#94a3b8',
              type: 'line',
            };
          },
        });

        // Edge hover detection - store source and target info
        const handleMouseMove = (e) => {
          const camera = rendererRef.current.getCamera();
          const renderer = rendererRef.current.getRenderer();
          const point = camera.viewToGraph(renderer, { x: e.clientX, y: e.clientY });

          let closestEdgeData = null;
          let minDist = 35;

          graph.forEachEdge((edge) => {
            const sourceNode = graph.getNodeAttributes(edge.source);
            const targetNode = graph.getNodeAttributes(edge.target);

            const dx = targetNode.x - sourceNode.x;
            const dy = targetNode.y - sourceNode.y;
            const len = Math.sqrt(dx * dx + dy * dy);
            if (len === 0) return;

            const t = Math.max(0, Math.min(1, ((point.x - sourceNode.x) * dx + (point.y - sourceNode.y) * dy) / (len * len)));
            const projX = sourceNode.x + t * dx;
            const projY = sourceNode.y + t * dy;
            const dist = Math.sqrt((point.x - projX) ** 2 + (point.y - projY) ** 2);

            if (dist < minDist) {
              minDist = dist;
              closestEdgeData = {
                edge: edge,
                source: sourceNode,
                target: targetNode,
                sourceLabel: sourceNode.label?.replace('\n', ' ') || edge.source,
                targetLabel: targetNode.label?.replace('\n', ' ') || edge.target,
              };
            }
          });

          setHoveredEdge(closestEdgeData);
        };

        containerRef.current.addEventListener('mousemove', handleMouseMove);

        setGraphReady(true);
      }
    } catch (error) {
      console.error('Error initializing knowledge graph:', error);
      setGraphError(error.message);
    }

    return () => {
      if (rendererRef.current) {
        rendererRef.current.kill();
      }
    };
  }, []);

  return (
    <div className="h-screen w-screen overflow-hidden">
      <div
        className="w-full h-full bg-cover bg-center"
        style={{ backgroundImage: `url(${assets.dashboardbg})` }}
      >
        <div className="flex h-full">
          {/* Sidebar */}
          <div className="w-64 backdrop-blur-sm">
            <div className="h-full flex flex-col p-6">
              <div className="flex items-center gap-2 mb-8">
                <img className="w-6 h-6" src={assets.logo} alt="Logo" />
                <h1 className="text-3xl font-bold">Knowledge</h1>
              </div>

              <nav className="flex-1 overflow-y-auto">
                <button
                  onClick={() => navigate('/dashboard')}
                  className="flex items-center gap-2 w-full p-4 text-left text-sm font-bold tracking-wide rounded-xl transition-colors mb-2 hover:bg-primary/20"
                >
                  <span className="text-xl">🏠</span>
                  <span className="flex-1">Dashboard</span>
                </button>
                <button
                  onClick={() => navigate('/knowledge-graph')}
                  className="flex items-center gap-2 w-full p-4 text-left text-sm font-bold tracking-wide rounded-xl transition-colors mb-2 bg-primary text-white"
                >
                  <span className="text-xl">🔗</span>
                  <span className="flex-1">Knowledge Graph</span>
                </button>
              </nav>

              {/* Legend */}
              <div className="pt-4 border-t border-gray-200/30">
                <h4 className="text-xs font-bold text-gray-400 mb-3 uppercase tracking-wide">Clusters</h4>
                <div className="space-y-2">
                  {[
                    { color: '#7C3AED', label: 'Cryptography' },
                    { color: '#06B6D4', label: 'Ethical Hacking' },
                    { color: '#F97316', label: 'Reconnaissance' },
                    { color: '#3B82F6', label: 'Security Goals' },
                  ].map((item) => (
                    <div key={item.label} className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                      <span className="text-xs text-gray-600">{item.label}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-4 space-y-1">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-0.5 bg-gray-400" style={{ opacity: 0.5 }} />
                    <span className="text-xs text-gray-500">Direct</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-0.5 border-t-2 border-dotted border-gray-400" style={{ opacity: 0.4 }} />
                    <span className="text-xs text-gray-500">Indirect</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Main Content */}
          <div className="flex-1 p-5">
            <div className="backdrop-blur-sm bg-base-white/95 p-7 h-full rounded-xl shadow-sm flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h1 className="text-2xl font-bold text-gray-800">Knowledge Graph</h1>
                </div>
              </div>

              <div className="flex-1 relative min-h-[400px]">
                {!graphReady && !graphError && (
                  <div className="flex items-center justify-center h-full">
                    <div className="text-center">
                      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
                      <p className="text-gray-500">Loading...</p>
                    </div>
                  </div>
                )}
                {graphError && (
                  <div className="flex items-center justify-center h-full">
                    <div className="text-center text-red-500">
                      <p className="text-xl mb-2">Error</p>
                      <p className="text-sm">{graphError}</p>
                    </div>
                  </div>
                )}
                <div
                  ref={containerRef}
                  className={`w-full h-full rounded-xl absolute inset-0 ${!graphReady ? 'invisible' : ''}`}
                  style={{ background: '#fafafa' }}
                />

                {/* Edge hover tooltip */}
                {hoveredEdge && (
                  <div className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-slate-800 text-white px-5 py-3 rounded-xl shadow-xl text-sm max-w-md">
                    <div className="flex items-center gap-3">
                      <span className="font-semibold text-purple-300">{hoveredEdge.sourceLabel}</span>
                      <span className="text-slate-400">⟷</span>
                      <span className="font-semibold text-cyan-300">{hoveredEdge.targetLabel}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default KnowledgeGraph;