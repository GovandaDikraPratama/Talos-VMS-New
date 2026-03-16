#!/bin/bash
# TALOS VMS Quick Commands

case "$1" in
  start)
    echo "🚀 Starting TALOS VMS..."
    pkill -f "node server.js" 2>/dev/null
    pkill -f "nodemon server.js" 2>/dev/null
    sleep 1
    cd /Users/mm/Documents/patrolvms/server
    npm start
    ;;
  dev)
    echo "🔧 Starting TALOS VMS in development mode..."
    pkill -f "node server.js" 2>/dev/null
    pkill -f "nodemon server.js" 2>/dev/null
    sleep 1
    cd /Users/mm/Documents/patrolvms/server
    npm run dev
    ;;
  stop)
    echo "🛑 Stopping TALOS VMS..."
    pkill -f "node server.js"
    pkill -f "nodemon server.js"
    echo "✅ Server stopped"
    ;;
  restart)
    echo "🔄 Restarting TALOS VMS..."
    pkill -f "node server.js"
    pkill -f "nodemon server.js"
    sleep 2
    cd /Users/mm/Documents/patrolvms/server
    npm start &
    sleep 3
    echo "✅ Server restarted"
    ;;
  status)
    echo "📊 TALOS VMS Status:"
    if curl -s http://localhost:3009/api/health > /dev/null 2>&1; then
      curl -s http://localhost:3009/api/health | jq .
      echo ""
      echo "✅ Server is ONLINE at http://localhost:3009"
    else
      echo "❌ Server is OFFLINE"
    fi
    ;;
  open)
    echo "🌐 Opening TALOS VMS in browser..."
    open http://localhost:3009
    ;;
  logs)
    echo "📋 Server logs:"
    tail -f /Users/mm/Documents/patrolvms/server/server.log 2>/dev/null || echo "No logs found. Start server with './talos.sh start' first."
    ;;
  *)
    echo "TALOS VMS - Video Management System"
    echo ""
    echo "Usage: ./talos.sh [command]"
    echo ""
    echo "Commands:"
    echo "  start      Start server in production mode"
    echo "  dev        Start server in development mode"
    echo "  stop       Stop running server"
    echo "  restart    Restart server"
    echo "  status     Check server status"
    echo "  open       Open TALOS VMS in browser"
    echo "  logs       View server logs"
    echo ""
    echo "Quick URLs:"
    echo "  http://localhost:3009           - Live View (4 cameras)"
    echo "  http://localhost:3009/#locations - Location Management"
    echo "  http://localhost:3009/#routes    - Route Builder"
    echo "  http://localhost:3009/#schedules - Schedule Management"
    echo ""
    ;;
esac
