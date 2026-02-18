#!/bin/bash
# TALOS VMS - Quick Test Script

echo "🧪 TALOS VMS Quick Test"
echo "======================="
echo ""

# 1. Check server
echo "1. Checking server status..."
STATUS=$(curl -s http://localhost:3009/api/health | jq -r '.status')
if [ "$STATUS" = "online" ]; then
    echo "   ✅ Server is ONLINE"
else
    echo "   ❌ Server is OFFLINE"
    exit 1
fi
echo ""

# 2. Check data
echo "2. Current data state:"
SCHEDULES=$(curl -s http://localhost:3009/api/schedules | jq -r '.total')
EXECUTIONS=$(curl -s http://localhost:3009/api/executions | jq -r '.total')
INCIDENTS=$(curl -s http://localhost:3009/api/incidents | jq -r '.total')
echo "   Schedules:  $SCHEDULES"
echo "   Executions: $EXECUTIONS"
echo "   Incidents:  $INCIDENTS"
echo ""

# 3. Get available routes
echo "3. Available routes:"
curl -s http://localhost:3009/api/routes | jq -r '.data[] | "   - \(.name) (\(.patrolPoints | length) points)"' | head -3
echo ""

# 4. Create test schedule
echo "4. Creating test schedule..."
SCHEDULE_ID=$(curl -s -X POST http://localhost:3009/api/schedules \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Quick Test Patrol",
    "routeId": "b1f2fa78-ed52-44b2-8e1a-a87cf4b213d7",
    "dueDate": "2026-02-08",
    "dueTime": "23:00"
  }' | jq -r '.data.id')

if [ -n "$SCHEDULE_ID" ]; then
    SCHEDULE_NUM=$(curl -s http://localhost:3009/api/schedules/$SCHEDULE_ID | jq -r '.data.scheduleNumber')
    echo "   ✅ Schedule created: $SCHEDULE_NUM (ID: $SCHEDULE_ID)"
else
    echo "   ❌ Failed to create schedule"
    exit 1
fi
echo ""

# 5. Ask to execute
echo "5. Execute patrol?"
echo "   This will:"
echo "   - Capture snapshots from all cameras"
echo "   - Run AI analysis"
echo "   - Create incidents for failures"
echo "   - Take about 1-2 minutes"
echo ""
read -p "   Execute now? (y/n) " -n 1 -r
echo ""
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo ""
    echo "   🚀 Executing patrol..."
    EXEC_RESULT=$(curl -s --max-time 180 -X POST http://localhost:3009/api/schedules/$SCHEDULE_ID/execute)
    EXEC_ID=$(echo $EXEC_RESULT | jq -r '.data.execution.id')
    EXEC_STATUS=$(echo $EXEC_RESULT | jq -r '.data.execution.status')
    COMPLETED=$(echo $EXEC_RESULT | jq -r '.data.execution.summary.completedPoints')
    TOTAL=$(echo $EXEC_RESULT | jq -r '.data.execution.summary.totalPoints')

    echo "   ✅ Execution completed!"
    echo "   Status: $EXEC_STATUS"
    echo "   Result: $COMPLETED/$TOTAL points completed"
    echo ""
    echo "6. View results:"
    echo "   - Reports: http://localhost:3009/#reports"
    echo "   - Incidents: http://localhost:3009/#incidents"
    echo "   - Execution ID: $EXEC_ID"
else
    echo ""
    echo "   Skipped execution."
    echo ""
    echo "6. To execute later:"
    echo "   - Open: http://localhost:3009/#schedules"
    echo "   - Find: $SCHEDULE_NUM"
    echo "   - Click: Execute button"
fi

echo ""
echo "✅ Test complete!"
echo ""
echo "📱 Access application:"
echo "   http://localhost:3009"
