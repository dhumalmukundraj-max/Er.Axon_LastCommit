import { describe, expect, it } from 'vitest';
import { parseErrorAnalysisResponse } from '../server/src/services/gemini';

describe('Gemini Error Analysis Response Parser', () => {
  it('parses a clean structured JSON diagnosis', () => {
    const raw = JSON.stringify({
      errorTitle: 'Missing VCRUNTIME140.dll',
      errorCategory: 'DLL',
      errorExplanation: 'A required Microsoft Visual C++ runtime file is missing.',
      possibleCauses: ['Visual C++ Redistributable not installed'],
      severityLevel: 'medium',
      confidenceLevel: 'high',
      confidenceNotes: 'Exact DLL name matches standard MSVC runtime.',
      recommendedSolutions: ['Install latest VC++ Redistributable'],
      stepByStepInstructions: ['Download official Microsoft installer', 'Run and restart'],
      commands: [
        {
          command: 'sfc /scannow',
          shell: 'cmd',
          explanation: 'Checks and repairs Windows system files.',
          safety: 'admin-required',
          requiresAdmin: true,
        },
      ],
      preventionTips: ['Keep Windows Update enabled'],
      insufficientEvidence: false,
    });

    const result = parseErrorAnalysisResponse(raw);
    expect(result.errorTitle).toBe('Missing VCRUNTIME140.dll');
    expect(result.errorCategory).toBe('DLL');
    expect(result.severityLevel).toBe('medium');
    expect(result.confidenceLevel).toBe('high');
    expect(result.commands).toHaveLength(1);
    expect(result.commands[0].requiresAdmin).toBe(true);
    expect(result.insufficientEvidence).toBe(false);
  });

  it('parses JSON wrapped in markdown code fences', () => {
    const raw = '```json\n{"errorTitle":"Network Timeout","severityLevel":"low","confidenceLevel":"low","insufficientEvidence":true}\n```';
    const result = parseErrorAnalysisResponse(raw);
    expect(result.errorTitle).toBe('Network Timeout');
    expect(result.insufficientEvidence).toBe(true);
    expect(result.confidenceLevel).toBe('low');
  });

  it('normalizes invalid severity and shell fields safely', () => {
    const raw = JSON.stringify({
      errorTitle: 'Test Error',
      severityLevel: 'EXTREME_UNKNOWN',
      confidenceLevel: 'MAYBE',
      commands: [{ command: 'ipconfig /flushdns', shell: 'zsh', explanation: 'Flush DNS', safety: 'unknown' }],
    });
    const result = parseErrorAnalysisResponse(raw);
    expect(result.severityLevel).toBe('medium');
    expect(result.confidenceLevel).toBe('medium');
    expect(result.commands[0].shell).toBe('cmd');
    expect(result.commands[0].safety).toBe('caution');
  });

  it('throws on non-JSON garbage response', () => {
    expect(() => parseErrorAnalysisResponse('Sorry I cannot help as JSON')).toThrow();
  });
});
