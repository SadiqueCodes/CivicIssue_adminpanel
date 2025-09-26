import { NextRequest, NextResponse } from 'next/server';
import Groq from 'groq-sdk';
import { supabase } from '@/lib/supabase';

// Initialize Groq (FREE & FAST)
const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY || '',
});

export async function POST(request: NextRequest) {
  try {
    const { message, context } = await request.json();

    // Get real-time data from Supabase
    const realTimeData = await getRealTimeData();
    
    let aiResponse: string;
    let suggestedActions: any[] = [];

    // Try Groq API (FREE)
    if (process.env.GROQ_API_KEY) {
      try {
        const completion = await groq.chat.completions.create({
          messages: [
            {
              role: 'system',
              content: 'You are an AI assistant for CivicIssue, a municipal issue management system. Provide actionable insights based on real data.'
            },
            {
              role: 'user',
              content: `Current System State:
              - Total Issues: ${realTimeData.totalIssues}
              - Pending: ${realTimeData.pendingIssues}
              - In Progress: ${realTimeData.inProgressIssues}
              - Resolved: ${realTimeData.resolvedIssues}
              - Critical Issues: ${realTimeData.criticalCount}
              
              User Question: ${message}
              
              Provide specific, actionable insights based on this real data. Be concise and helpful.`
            }
          ],
          model: 'llama-3.1-70b-versatile', // Fast & free model
          temperature: 0.7,
          max_tokens: 500,
        });

        aiResponse = completion.choices[0]?.message?.content || '';
        suggestedActions = extractSmartActions(aiResponse, realTimeData);
      } catch (error) {
        console.error('Groq API error:', error);
        aiResponse = generateIntelligentResponse(message, realTimeData);
        suggestedActions = generateDataDrivenActions(message, realTimeData);
      }
    } else {
      // Use intelligent mock with real data (NO API KEY NEEDED)
      aiResponse = generateIntelligentResponse(message, realTimeData);
      suggestedActions = generateDataDrivenActions(message, realTimeData);
    }

    return NextResponse.json({
      response: aiResponse,
      suggested_actions: suggestedActions,
      context_updates: {},
    });
  } catch (error) {
    console.error('AI Chat error:', error);
    
    return NextResponse.json({
      response: "I'm analyzing the current situation. Let me fetch the latest data for you.",
      suggested_actions: [
        { type: 'view', label: 'View Dashboard', target: '/dashboard' },
      ],
      context_updates: {},
    });
  }
}

async function getRealTimeData() {
  try {
    const { data: issues } = await supabase
      .from('issues')
      .select('*');
    
    const totalIssues = issues?.length || 0;
    const pendingIssues = issues?.filter(i => i.status === 'pending').length || 0;
    const inProgressIssues = issues?.filter(i => i.status === 'in_progress').length || 0;
    const resolvedIssues = issues?.filter(i => i.status === 'resolved').length || 0;
    const criticalCount = issues?.filter(i => i.priority === 'critical').length || 0;

    return {
      totalIssues,
      pendingIssues,
      inProgressIssues,
      resolvedIssues,
      criticalCount,
      issues: issues || []
    };
  } catch (error) {
    console.error('Error fetching real-time data:', error);
    return {
      totalIssues: 0,
      pendingIssues: 0,
      inProgressIssues: 0,
      resolvedIssues: 0,
      criticalCount: 0,
      issues: []
    };
  }
}

function generateIntelligentResponse(message: string, data: any): string {
  const lowerMessage = message.toLowerCase();
  
  if (lowerMessage.includes('critical') || lowerMessage.includes('urgent')) {
    if (data.criticalCount === 0) {
      return "Good news! There are currently no critical issues requiring immediate attention.";
    }
    return `I've identified ${data.criticalCount} critical issues requiring immediate attention. These should be prioritized for fastest resolution.`;
  }
  
  if (lowerMessage.includes('status') || lowerMessage.includes('overview')) {
    return `Current system status: ${data.totalIssues} total issues with ${data.pendingIssues} pending, ${data.inProgressIssues} in progress, and ${data.resolvedIssues} resolved. ${data.criticalCount > 0 ? `Alert: ${data.criticalCount} critical issues need attention!` : 'No critical issues at this time.'}`;
  }
  
  if (lowerMessage.includes('performance')) {
    const resolutionRate = data.totalIssues > 0 ? ((data.resolvedIssues / data.totalIssues) * 100).toFixed(1) : 0;
    return `System performance: ${resolutionRate}% resolution rate. ${data.inProgressIssues} issues are being actively worked on. ${data.pendingIssues > 10 ? 'High backlog detected - consider allocating more resources.' : 'Workload is manageable.'}`;
  }
  
  // Default response
  return `Based on current data: ${data.totalIssues} active issues in the system. ${data.criticalCount > 0 ? `Priority: ${data.criticalCount} critical issues need immediate attention.` : 'All systems operating normally.'} How can I help you manage these issues?`;
}

function generateDataDrivenActions(message: string, data: any): any[] {
  const actions = [];
  const lowerMessage = message.toLowerCase();
  
  if ((lowerMessage.includes('critical') || lowerMessage.includes('urgent')) && data.criticalCount > 0) {
    actions.push(
      { 
        type: 'filter', 
        label: `View ${data.criticalCount} Critical Issues`, 
        filter: { priority: 'critical', status: 'pending' } 
      }
    );
  }
  
  if (data.pendingIssues > 20) {
    actions.push(
      { 
        type: 'alert', 
        label: `Review ${data.pendingIssues} Pending Issues`, 
        filter: { status: 'pending' } 
      }
    );
  }
  
  // Always include a dashboard action
  if (actions.length === 0) {
    actions.push(
      { 
        type: 'view', 
        label: 'View Dashboard', 
        target: '/dashboard' 
      }
    );
  }
  
  return actions;
}

function extractSmartActions(response: string, data: any): any[] {
  const actions = [];
  
  if (response.includes('critical') && data.criticalCount > 0) {
    actions.push({ 
      type: 'filter', 
      label: 'Show Critical Issues', 
      filter: { priority: 'critical' } 
    });
  }
  
  if (response.includes('assign') || response.includes('team')) {
    actions.push({ 
      type: 'assign', 
      label: 'Manage Assignments', 
      action: 'show_assignment_modal' 
    });
  }
  
  return actions.length > 0 ? actions : generateDataDrivenActions('', data);
}