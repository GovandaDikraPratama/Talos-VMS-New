# TALOS VMS - Documented Tasks and Workflows

## Performance Debugging Workflow

### Task: Debug JavaScript Performance Issues
**Last performed:** October 2024
**Problem:** Severe computer slowdown when running patrol functionality

**Files to analyze:**
- `server/public/js/patrolManagement.js` - Main patrol workflow file (2995 lines)
- Browser developer tools for memory and CPU analysis
- System performance monitoring

**Debugging Steps:**
1. **Identify Symptoms**: Computer becomes very slow when accessing patrol functionality
2. **Analyze Code Structure**: Look for timer patterns, memory leaks, and recursive functions
3. **Focus on Timer Management**: Check for setTimeout/setInterval usage and cleanup
4. **Trace Resource Cleanup**: Verify proper cleanup of event listeners and DOM elements
5. **Check for Infinite Loops**: Look for recursive setTimeout chains without proper termination

**Root Cause Analysis:**
- Recursive setTimeout chain in JavaScript creating infinite timer loops
- Each page refresh spawned additional timer chains without cleanup
- Exponential CPU usage growth: 1 timer → 2 timers → 3 timers exponentially
- Memory leaks from accumulated DOM elements and event listeners

**Solution Implementation:**
- Replace recursive setTimeout with controlled setInterval system
- Implement proper timer tracking variables (`cameraStatusTimeout`)
- Add comprehensive cleanup methods (`cleanup()`, `stopCameraStatusMonitoring()`)
- Enhance `init()` and `resetWorkflow()` methods with proper cleanup
- Implement toast notification limits to prevent DOM accumulation
- Add new methods: `startCameraStatusMonitoring()`, `updateCameraStatusOnce()`

**Important notes:**
- The performance issue was in `patrolManagement.js`, not `patrol.js` (which doesn't exist)
- Timer management is critical for long-running JavaScript applications
- Always implement cleanup functions for any recurring timers or intervals
- Test memory usage over extended periods to catch accumulation issues

**Validation:**
- Monitor CPU usage before and after fixes
- Check for memory leaks using browser developer tools
- Verify system responsiveness during extended usage
- Confirm timer cleanup on page navigation and component destruction

## Phase Implementation Workflow

### Task: Implement New Development Phase
**Pattern:** Incremental development with clear milestone validation

**Standard Phase Structure:**
1. **Planning**: Define clear requirements and acceptance criteria
2. **Implementation**: Build core functionality with error handling
3. **Testing**: Manual testing with real hardware (cameras)
4. **Integration**: Ensure compatibility with existing phases
5. **Documentation**: Update memory bank and project documentation

**Phase Dependencies:**
- Phase 1 (Live View) → Phase 2 (Patrol Management) → Phase 3 (AI Analysis) → Phase 4 (Execution)
- Each phase must be production-ready before proceeding to next

## AI Integration Workflow

### Task: Integrate New AI Analysis Features
**Last performed:** Phase 2.3 and 2.4 implementation

**Integration Steps:**
1. **API Configuration**: Set up OpenWebUI API endpoint and authentication
2. **Streaming Implementation**: Use Server-Sent Events (SSE) for real-time progress
3. **Sequential Processing**: Process cameras one at a time (1→2→3→4)
4. **UI Feedback**: Provide visual feedback for each processing stage
5. **Error Handling**: Graceful degradation when AI service unavailable

**Key Implementation Patterns:**
- SSE streaming for real-time updates
- Modal-based UI with progress indicators
- Two-stage AI analysis (image analysis + checklist generation)
- Proper cleanup of streaming connections

## Memory Bank Maintenance Workflow

### Task: Update Memory Bank Files
**Frequency:** After significant changes or debugging sessions

**Update Process:**
1. **Review Changes**: Identify what has changed since last update
2. **Update context.md**: Current work focus and recent changes
3. **Update architecture.md**: If system architecture changed
4. **Update tech.md**: If technologies or patterns changed
5. **Add tasks.md entries**: Document new repeatable workflows

**Files to Review:**
- All core memory bank files for consistency
- Project documentation alignment
- Code comments and inline documentation

## Camera Integration Workflow

### Task: Add or Modify Camera Configurations
**Hardware:** 192.168.12.120 RTSP cameras

**Integration Steps:**
1. **Network Validation**: Confirm camera accessibility on network
2. **RTSP Testing**: Test RTSP URLs with ffmpeg directly
3. **ISAPI Testing**: Test snapshot capture with curl and digest auth
4. **Configuration Update**: Update camera mappings and labels
5. **UI Updates**: Modify frontend to reflect camera changes

**Authentication Requirements:**
- Digest authentication (not Basic auth)
- Credentials: admin:cctv1234!
- Test with curl: `curl --digest -u admin:cctv1234! [ISAPI_URL]`

## Troubleshooting Common Issues

### Camera Connection Issues
1. Check network connectivity to 192.168.12.120
2. Verify RTSP URLs and channel numbers
3. Test digest authentication credentials
4. Check FFmpeg parameters and TCP transport

### AI Service Issues
1. Verify API endpoint accessibility
2. Check authentication credentials
3. Test with simple API calls
4. Implement fallback to manual checklist mode

### Performance Issues
1. Monitor memory usage and timer management
2. Check for resource leaks and cleanup issues
3. Validate DOM element accumulation
4. Test with extended usage periods

### UI/UX Issues
1. Check modal state management and cleanup
2. Verify event listener attachment and removal
3. Test browser compatibility across different browsers
4. Validate responsive design on different screen sizes

## Development Best Practices

### Code Quality
- Always implement cleanup functions for timers and intervals
- Use proper error handling with try-catch blocks
- Implement graceful degradation for external service failures
- Document complex workflows and state management

### Testing Strategy
- Manual testing with real hardware when possible
- Browser compatibility testing across major browsers
- Performance testing with extended usage scenarios
- Network failure simulation and recovery testing

### Documentation
- Update memory bank after significant changes
- Maintain inline code comments for complex logic
- Document configuration requirements and dependencies
- Keep deployment and setup instructions current