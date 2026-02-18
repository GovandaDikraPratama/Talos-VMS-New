flowchart TB
    subgraph SETUP["SETUP PHASE"]
        S1([Start]) --> S2[Add Location]
        S2 --> S3{4 Locations?}
        S3 -->|No| S2
        S3 -->|Yes| S4[Create Checklist Manually]
        S4 --> S5[Create Patrol Route]
        S5 --> S6[Add Patrol Point]
        S6 --> S7[Select Location]
        S7 --> S8{Checklist?}
        S8 -->|Existing| S9[Select from Library]
        S8 -->|AI Generate| S10[Click Generate Checklist]
        S10 --> S11[Capture Image]
        S11 --> S12[AI Generates Items]
        S12 --> S13[User Edits Items]
        S13 --> S14[Save Checklist]
        S14 --> S15[Auto-Assign to Point]
        S9 --> S16{More Points?}
        S15 --> S16
        S16 -->|Yes| S6
        S16 -->|No| S17[Save Route]
        S17 --> S18[Create One-Time Schedule]
        S18 --> S19([Setup Done])
    end

    subgraph EXECUTE["PATROL EXECUTION"]
        E1([Trigger]) --> E2{Type?}
        E2 -->|Scheduled| E3[Due Time Arrives]
        E2 -->|Manual| E4[User Clicks Run Now]
        E3 --> E5[Status: Not Started to Open]
        E4 --> E5
        E5 --> E6[Get Route and Points]
        E6 --> E7{Each Point}
        E7 --> E8[Capture Image]
        E8 --> E9{Online?}
        E9 -->|No| E10[Log Error Skip]
        E9 -->|Yes| E11[Store Image]
        E11 --> E12{Checklist?}
        E12 -->|No| E7
        E12 -->|Yes| E13[AI Analyzes]
        E13 --> E14{Failed Items?}
        E14 -->|No| E7
        E14 -->|Yes| E15[Create Draft Incident]
        E15 --> E7
        E7 -->|Done| E16[Status: Open to Closed]
        E10 --> E7
        E16 --> E17([Complete])
    end

    subgraph INCIDENT["INCIDENT MANAGEMENT"]
        I1([Review]) --> I2[Filter Draft Status]
        I2 --> I3[Review Auto Incidents]
        I3 --> I4{Valid?}
        I4 -->|Yes| I5[Draft to Open]
        I4 -->|No| I6[Draft to Closed]
        I5 --> I7[Work on Open]
        I7 --> I8{Resolved?}
        I8 -->|No| I7
        I8 -->|Yes| I9[Open to Closed]
        I9 --> I10([Done])
        I6 --> I10
    end

    subgraph REPORT["PATROL REPORT"]
        R1([View]) --> R2[Filter Executions]
        R2 --> R3[Select Execution]
        R3 --> R4[View Details]
        R4 --> R5[View Images]
        R4 --> R6[View Results]
        R4 --> R7[View Incidents]
    end

    subgraph LIVE["LIVE VIEW"]
        L1([Monitor]) --> L2[Show 2x2 Grid]
        L2 --> L3{Status}
        L3 -->|Online| L4[Show Stream]
        L3 -->|Offline| L5[Show No Signal]
    end

    S19 --> E1
    E17 --> I1
    E17 --> R1
