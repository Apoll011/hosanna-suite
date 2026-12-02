/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { pt } from "./pt";

export const en: typeof pt = {
  "common": {
    "library": "Library",
    "collections": "Collections",
    "settings": "Settings",
    "analytics": "Analytics",
    "folders": "Folders",
    "root": "Root",
    "song": "Song",
    "songs": "Songs",
    "folder": "Folder",
    "score": "Score",
    "location": "Location",
    "or": "Or"
  },
  "table": {
    "showing": "Showing",
    "to": "to",
    "of": "of",
    "display": "Display:",
    "all": "All ({count})",
    "prevPage": "Previous Page",
    "nextPage": "Next Page"
  },
  "sidebar": {
    "drive": "{name} Drive",
    "foldersCount": "Folders ({count})",
    "openSettings": "Settings",
    "openAnalytics": "Analytics",
    "switchWorkspace": "Switch workspace",
    "manageOrganization": "Manage organization"
  },
  "addressBar": {
    "atRootLevel": "At Root Level",
    "upOneLevel": "Go up one level",
    "upToRoot": "Go up to the Root folder",
    "searchLibrary": "Search library...",
    "searchFolders": "Search folders...",
    "searchCollections": "Search collections...",
    "create": "Create...",
    "createNew": "Create New",
    "newSong": "New Song",
    "importSongs": "Import Songs from another Provider",
    "newFolder": "New Folder",
    "newCollection": "New Collection"
  },
  "toolbar": {
    "filters": "Filters",
    "openFilters": "Open Advanced Filters",
    "archived": "Archived",
    "showArchived": "Show archived",
    "hideArchived": "Hide archived",
    "sortServices": "Sort services",
    "sortFiles": "Sort files",
    "dateDesc": "Date: Newest",
    "dateAsc": "Date: Oldest",
    "nameAsc": "Name (A-Z)",
    "nameDesc": "Name (Z-A)",
    "artistAsc": "Artist (A-Z)",
    "artistDesc": "Artist (Z-A)",
    "viewMode": "View mode",
    "gridView": "Grid view",
    "listView": "List view",
    "density": "View density",
    "comfortable": "Comfortable",
    "compact": "Compact",
    "numberAsc": "Number (Lowest-Biggest)",
    "numberDesc": "Number (Biggest-Lowest)",
    "songNumberAsc": "Biggest songs number",
    "songNumberDesc": "Lowest songs number"
  },
  "commandPalette": {
    "sections": {
      "currentSong": "Current Song"
    },
    "navDrive": "Go to Drive (Home)",
    "navSongs": "Go to Song Library",
    "navServices": "Go to Services / Plans",
    "navSettings": "Go to System Settings",
    "navOrganization": "Go to Printing settings",
    "navAnalytics": "Go to Analytics",
    "navAgenda": "Go to Agenda",
    "createSong": "Create New Song",
    "importCifra": "Import Song from CifraClub",
    "createFolder": "Create New Folder",
    "uploadFiles": "Upload Files",
    "openFilters": "Open Advanced Filters Panel",
    "printSong": "Print Song: \"{title}\"",
    "moveSong": "Move Song: \"{title}\"",
    "deleteSong": "Delete Song: \"{title}\"",
    "deleteService": "Delete Service: \"{name}\""
  },
  "palette": {
    "searchPlaceholder": "Type a command or search Hosanna Studio..."
  },
  "settings": {
    "pageDesc": "Appearance, durations, responsibilities, and studio features.",
    "tabs": {
      "app": "Application",
      "features": "Features & Support",
      "about": "About",
      "services": "Services",
      "responsibilities": "Responsibilities"
    },
    "services": {
      "pageDesc": "Usual start time and how services behave while editing."
    },
    "durations": {
      "pageDesc": "Default song and sermon lengths when building a service."
    },
    "responsibilities": {
      "pageDesc": "Agenda roles you can assign when planning services."
    },
    "billing": {
      "planName": "Hosanna Cloud"
    },
    "features": {
      "earlyAccess": {
        "title": "Early Access Features",
        "subtitle": "Enable or disable beta features.",
        "unavailable": "PostHog isn't available in this environment.",
        "empty": "No early access features available right now.",
        "enrolled": "Enrolled",
        "docs": "Learn more",
        "comingSoon": "Coming soon",
        "interested": "Interested",
        "loadError": "Couldn't load features."
      },
      "support": {
        "title": "Support & Feedback",
        "subtitle": "Chat with us, report bugs, or request features.",
        "unavailable": "Chat support isn't available in this environment.",
        "noTickets": "No conversations yet. Start one below.",
        "newTicket": "New conversation",
        "startNew": "Start a new conversation",
        "requestFeature": "Request feature",
        "requestFeatureMsg": "Hi! I'd like to request a new feature: ",
        "reportBug": "Report bug",
        "reportBugMsg": "Hi! I'd like to report a bug: ",
        "chatEmpty": "No messages yet. Send one below.",
        "placeholder": "Write a message… (Enter to send)",
        "restore": "Restore conversations",
        "restoreDesc": "Enter your email to receive a link that restores your previous conversations on this browser.",
        "restoreSent": "Recovery link sent, check your email!",
        "emailPlaceholder": "your@email.com",
        "sendLink": "Send link",
        "loadError": "Something went wrong loading this.",
        "sendError": "Message couldn't be sent, try again.",
        "restoreRateLimited": "Too many requests, try again in a bit.",
        "restoreError": "Couldn't send the recovery email.",
        "noMessagesYet": "No messages yet",
        "messages": "messages",
        "loadMore": "Load more",
        "ai": "AI assistant",
        "team": "Support",
        "readOnlyTicket": "This isn't your most recent conversation, so replies can't be sent from here.",
        "startNewInstead": "Start a new message instead"
      }
    },
    "offlineTitle": "Offline Mode",
    "offlineDesc": "Account, organization, and member settings require an internet connection and are disabled.",
    "appearance": {
      "navigationTitle": "Navigation & Structure",
      "navigationDesc": "Adjust how repertoires and folders are arranged in your workspace.",
      "showFolderTree": "Show Hierarchical Folder Tree",
      "showFolderTreeDesc": "Displays the complete structure of folders and subfolders in the left sidebar.",
      "studioTitle": "Music Studio Preferences",
      "studioDesc": "Default chord and lyrics display settings for this browser.",
      "onDevice": "On This Device",
      "showChords": "Show Chords by Default",
      "showChordsDesc": "Automatically enables the chord line (ChordPro) when opening song viewer, rehearsal, and projection mode for musicians.",
      "songScoreTitle": "Song Score",
      "songScoreDesc": "Show a quality score indicator on each song card in the explorer.",
      "songScoreBadge": "Explorer",
      "showSongScore": "Show song score",
      "showSongScoreDesc": "Display a completeness score on each song card in the explorer.",
      "songScoreStyle": "Visualization style",
      "scoreLayout": {
        "ring": "Ring",
        "ringDesc": "Circular arc around the song icon",
        "bar": "Bar",
        "barDesc": "Thin progress bar below the title",
        "dots": "Dots",
        "dotsDesc": "Row of five pip indicators",
        "badge": "Badge",
        "badgeDesc": "Coloured pill chip with the score"
      }
    },
    "toast": {
      "folderTreeVisible": "Folder tree visible in sidebar.",
      "folderTreeHidden": "Folder tree hidden.",
      "chordsVisible": "Chords enabled by default in songs.",
      "chordsHidden": "Lyrics only visible by default.",
      "orgSaved": "Organization settings saved successfully!",
      "orgSaveError": "Error saving settings: {error}"
    },
    "general": {
      "readOnly": "Read Only",
      "durationsDesc": "Enter average times in minutes and seconds to estimate service duration.",
      "songLabel": "Song / Music",
      "sermonLabel": "Preaching / Sermon",
      "usualStartTime": "Usual service start time",
      "usualStartTimeDesc": "Proposed start for Sunday Service events, and used when printing a service with no linked agenda event.",
      "behaviorTitle": "Service & Order of Service Behavior",
      "showDuration": "Show Estimated Total Duration",
      "showDurationDesc": "Sums up minutes of songs and speaking moments to calculate total service time.",
      "showNotes": "Enable Technical & Dynamic Notes",
      "showNotesDesc": "Allows leaders and team to add key, dynamic, and observation notes to each item.",
      "autoSave": "Save Drafts Automatically (Autosave)",
      "autoSaveDesc": "Continuously saves changes while preparing and reordering the musical lineup.",
      "reset": "Reset Values",
      "saving": "Saving preferences...",
      "save": "Save Preferences",
      "loading": "Loading organization preferences...",
      "commError": "Communication error",
      "responsibilities": {
        "title": "Agenda Responsibilities",
        "count": {
          "one": "{count} responsibility",
          "other": "{count} responsibilities"
        },
        "empty": "No responsibilities created yet.",
        "hint": "Changes are applied when you save the settings.",
        "newLabel": "New responsibility",
        "nameLabel": "Name",
        "namePlaceholder": "e.g. Video, Livestream...",
        "iconLabel": "Icon",
        "colorLabel": "Color",
        "add": "Add",
        "remove": "Remove responsibility"
      }
    },
    "workspace": {
      "switchOrgError": "Could not switch workspace: {error}"
    },
    "about": {
      "title": "About Hosanna Studio",
      "controlPanel": "Control Panel",
      "copyright": "© {year} Embrace & Tiago Inês. Code under AGPL-3.0-only license.",
      "studioVersion": "Studio Version",
      "openSourceBanner": "This project is <strong>open-source</strong>! We believe in free software to equip and support communities.",
      "viewRepo": "View Repository",
      "supportedFormats": "Supported Import Formats",
      "thirdPartyLicenses": "Third-Party Library Licenses ({count})",
      "productTourTitle": "Product tour",
      "productTourDesc": "Review the essentials of the interface tailored to your role in the organization.",
      "productTourRelaunch": "Start tour",
      "interactiveTourRelaunch": "Interactive tour"
    }
  },
  "tour": {
    "product": {
      "missedTitle": "Product tour available",
      "missedDesc": "There’s a guided tour of the essential features. Would you like to see it now?",
      "missedAction": "Start tour",
      "unavailableTitle": "Tour unavailable",
      "unavailableDesc": "Couldn’t start the tour on this screen. Go back to Drive and try again.",
      "controls": {
        "next": "Next",
        "previous": "Back",
        "done": "Done",
        "close": "Close",
        "progress": "{{current}} of {{total}}",
        "tryInteractive": "Interactive tour"
      },
      "welcome": {
        "title": "Welcome to Hosanna Studio",
        "description": "This short tour highlights what’s essential for your role. You can skip anytime and relaunch from Settings → About."
      },
      "drive": {
        "title": "Drive",
        "description": "This is your organization’s library, folders and songs, like a file explorer."
      },
      "library": {
        "title": "Library",
        "description": "See every song in one place, regardless of which folder it’s in."
      },
      "collections": {
        "title": "Collections",
        "description": "Group songs into reusable lists for rehearsals or themes."
      },
      "services": {
        "title": "Services",
        "description": "Build your order of worship with songs, notes, and service moments."
      },
      "agenda": {
        "title": "Agenda",
        "description": "Plan events and link them to services when you need to."
      },
      "search": {
        "title": "Search",
        "description": "Quickly find folders, songs, and services. Advanced syntax is in the help icon."
      },
      "create": {
        "title": "Create",
        "description": "Use the + button to create songs, folders, services, and more, based on your permissions."
      },
      "settings": {
        "title": "Account & settings",
        "description": "Open personal preferences, organization settings, and more from your profile."
      },
      "finish": {
        "title": "You’re ready to go",
        "description": "Relaunch this tour anytime from Settings → About. To practice with demo data, try the interactive tour."
      }
    },
    "interactive": {
      "controls": {
        "next": "Next",
        "skipStep": "Skip step",
        "skipTour": "Exit tour",
        "waiting": "Do the action described (or skip this step).",
        "done": "Done",
        "progress": "{{current}} of {{total}}"
      },
      "intro": {
        "welcome": {
          "title": "Interactive tour",
          "description": "This is an isolated demo environment. Some steps wait for you to act; others just need Next. Click Next to begin."
        },
        "sandbox": {
          "title": "Safe sandbox data",
          "description": "Nothing here syncs to your real organization. Explore freely. Click Next to continue."
        }
      },
      "folders": {
        "createBtn": {
          "title": "Open the Create menu",
          "description": "Click the + button to see what you can create."
        },
        "create": {
          "title": "Create a folder",
          "description": "Create a new folder, pick “New Folder” in the menu (e.g. “Rehearsals”). The tour continues once it exists."
        },
        "drive": {
          "title": "Drive",
          "description": "Folders organize your library. You can drag songs between folders later."
        }
      },
      "songs": {
        "create": {
          "title": "Create a song",
          "description": "Use + → New song. Next the tour will ask you to open it in the editor."
        },
        "open": {
          "title": "Open a song",
          "description": "Go to Library, then open the song you created (double-click a row). You can also double-click it in Drive."
        }
      },
      "chordpro": {
        "editor": {
          "title": "ChordPro editor",
          "description": "This is the editor. On empty lines you can use shortcuts the editor expands for you, like smart snippets."
        },
        "snippets": {
          "title": "TAB completes directives",
          "description": "On an empty line type a (or artist) and press TAB, the editor fills {artist: …}. The placeholder is selected: type over it, then TAB again for the next field. Also try t (title) or ! for a full template."
        },
        "chords": {
          "title": "Chords with [ ]",
          "description": "Write chords in square brackets, e.g. [G] or [Am], right above the lyrics. The preview formats them for you."
        },
        "preview": {
          "title": "Preview",
          "description": "Watch the result on the right as you edit, great for rehearsal and printing."
        },
        "save": {
          "title": "Save your changes",
          "description": "Try a snippet or a chord, then save (Ctrl+S or the button) to continue."
        }
      },
      "collections": {
        "nav": {
          "title": "Collections",
          "description": "Open Collections in the sidebar."
        },
        "create": {
          "title": "Create a collection",
          "description": "Create a collection (e.g. “Christmas”) to group reusable songs."
        },
        "backToDrive": {
          "title": "Back to Drive",
          "description": "Now go back to Drive, we’ll use the same shortcuts as a file explorer."
        },
        "selection": {
          "title": "Select like a file explorer",
          "description": "Click an item to select it. Ctrl+click (⌘ on Mac) adds more; Shift+click selects a range. You can also drag on empty space in Drive to draw a marquee over multiple items. Try selecting something."
        },
        "openFolder": {
          "title": "Open a folder",
          "description": "Double-click a folder (or select it and press Enter) to open it."
        },
        "selectAll": {
          "title": "Select all",
          "description": "Inside the folder, press Ctrl+A (⌘+A on Mac) to select every item."
        },
        "contextMenu": {
          "title": "Context menu",
          "description": "With the selection active, right-click one of the selected items."
        },
        "addSongs": {
          "title": "Add to collection",
          "description": "In the menu, choose “Add to Collection” and pick the collection you created."
        }
      },
      "services": {
        "nav": {
          "title": "Services",
          "description": "Open Services in the sidebar."
        },
        "create": {
          "title": "Create a service",
          "description": "Create a new service. Next the tour will ask you to open it and build the order of worship."
        },
        "builder": {
          "title": "Service builder",
          "description": "Open the service (double-click) to see the builder, songs, announcements, scripture, and more."
        },
        "elements": {
          "title": "Service elements",
          "description": "Add songs and reorder elements. This is the main tool for the worship team."
        }
      },
      "agenda": {
        "nav": {
          "title": "Agenda",
          "description": "Open Agenda in the sidebar."
        },
        "create": {
          "title": "Create an event",
          "description": "Create an event and optionally link it to a service."
        }
      },
      "finish": {
        "done": {
          "title": "Tour complete",
          "description": "Great work! You can close this tab and return to your organization, or keep exploring the demo."
        }
      }
    }
  },
  "layout": {
    "newVersionDesc": "A new version of Hosanna Studio is available.",
    "statusFolders": "{count} Folders",
    "statusFiles": "{count} Files",
    "statusTotal": "{count} Total",
    "rootLocation": "/ (Root)",
    "rootDirectory": "Root Directory",
    "items": "items",
    "dragItems": "{count} items",
    "movedItems": "{count} item(s) moved successfully!",
    "deletedItems": "{count} item(s) deleted successfully!",
    "moveError": "Error moving items. Changes were reverted.",
    "folderNameMismatch": "The entered folder name does not match the folder name.",
    "uploadSuccess": "{count} {type} file(s) uploaded successfully to \"{folder}\"!",
    "uploadError": "Error uploading {count} {type} file(s)",
    "uploadIgnored": "Ignored {count} {type} file(s)",
    "uploadErrorGeneric": "Failed to import files.",
    "importProgressTitle": "Importing files",
    "importProgressSongbookTitle": "Processing SongbookPro backup",
    "importProgressStarting": "Preparing import…",
    "importProgressFiles": "files",
    "importProgressReading": "Reading {name}…",
    "importProgressProcessing": "Processing… ({done}/{total})",
    "importProgressWriting": "Saving songs… ({done}/{total})",
    "importProgressSongbookReadyTitle": "Backup ready",
    "importProgressSongbookReadyDesc": "Found {count} songs. Choose setlists and confirm the import."
  },
  "foldersPage": {
    "dropHere": "Drop files here",
    "dropHereDesc": "Files will be imported to \"{folder}\"",
    "loading": "Loading file explorer...",
    "noResults": "No matching files or folders",
    "emptyTitle": "This Folder is Empty",
    "noResultsDesc": "No items in \"{folder}\" match \"{query}\".",
    "emptyRootDesc": "There are no folders or songs at the root level yet.",
    "emptyFolderDesc": "No songs have been added to \"{folder}\" yet.",
    "dragOrClick": "Drag and drop files here or click to upload",
    "uploading": "Preparing files…",
    "uploadError": "Could not prepare these files"
  },
  "songEditor": {
    "loading": "Loading score...",
    "notFoundTitle": "Song Not Found",
    "notFoundDesc": "The requested song does not exist or has been deleted.",
    "untitled": "Untitled",
    "unsaved": "Unsaved changes",
    "editorOnly": "Editor Only",
    "split": "Split Screen",
    "previewOnly": "Preview Only",
    "chordproHelp": "ChordPro Help",
    "code": "Code",
    "editorSettings": "Editor Settings",
    "loadingEditor": "Loading editor...",
    "preview": "Visual Preview",
    "readingSettings": "Reading Settings",
    "variant": "Song variant",
    "defaultVariant": "Default"
  },
  "collectionsPage": {
    "edit": "Edit",
    "delete": "Delete",
    "songCount": {
      "one": "{count} song",
      "other": "{count} songs"
    },
    "deleteTitle": "Delete Collection",
    "deleteMessage": "Are you sure you want to move the collection \"{name}\" to trash? Songs will remain in your library.",
    "deletePermanentMessage": "Are you sure you want to delete \"{name}\"? Songs will remain in your library.",
    "notFoundTitle": "Collection not found",
    "notFoundDesc": "The collection you are looking for may have been removed.",
    "backToCollections": "Back to Collections",
    "addSongs": "Add Songs",
    "viewSong": "View Song",
    "removeFromCollection": "Remove from Collection",
    "removeSongTitle": "Remove from Collection",
    "removeSongMessage": "Do you want to remove \"{title}\" from this collection? The song will remain in the library.",
    "emptyTitle": "This collection does not have songs yet",
    "emptyDesc": "Add songs from your library to organize them in this collection.",
    "noSearchResultsTitle": "No matching songs found",
    "noSearchResultsDesc": "No songs found for \"{query}\".",
    "newCollection": "New Collection",
    "editCollection": "Edit Collection",
    "addToCollection": "Add to Collection",
    "selectCollectionPrompt": "Select destination collection:",
    "noCollectionsAvailable": "No collections found.",
    "deleteManyTitle": "Delete collections",
    "deleteManyMessage": "Move {count} collections to the trash? The songs stay in the library.",
    "createCollectionFirst": "Create a collection first to add songs."
  },
  "songsPage": {
    "createSong": "Create New Song",
    "subtitle": {
      "one": "Manage your chord sheet collection ({count} song)",
      "other": "Manage your chord sheet collection ({count} songs)"
    },
    "root": "Root",
    "loading": "Loading library...",
    "loadError": "Error loading songs: {error}",
    "noResults": "No songs found",
    "noResultsDesc": "No songs match this search.",
    "emptyDesc": "No songs yet.",
    "titlePath": "Title & Path",
    "artist": "Artist",
    "folder": "Folder",
    "tags": "Tags",
    "updatedAt": "Updated",
    "actions": "Actions",
    "openEditor": "Open Editor",
    "delete": "Delete",
    "multiSelect": "Multi-Select",
    "moveCount": "Move {count} songs",
    "deleteCount": "Delete {count} songs",
    "deselect": "Clear selection",
    "openInEditor": "Open in Editor",
    "moveSong": "Move Song",
    "deleteSong": "Delete Song",
    "zeroSongs": "0 songs",
    "songsWord": "songs"
  },
  "modals": {
    "importRightsNotice": "Only import content you have the right to use. You are responsible for any required permissions and licences, including CCLI. Hosanna does not provide or license music.",
    "sheetMusicImport": {
      "title": "Import Sheet Music",
      "progressTitle": "Reading sheet music…",
      "readyTitle": "Sheet music ready",
      "readyDesc": "Logos is reading your sheet music with AI.",
      "success": "Imported {count} song",
      "failed": "Could not import this sheet music.",
      "saveSong": "Save Song",
      "saving": "Saving…",
      "cancel": "Cancel Import",
      "cancelling": "Cancelling…",
      "cancelledByUser": "Import cancelled.",
      "cancelledTitle": "Import cancelled",
      "errorTitle": "Import failed",
      "processing": "Logos is reading your sheet music…",
      "pageCount": "{count} pages",
      "singlePage": "1 page",
      "confidence": "{value}% confidence",
      "warningsCount": "{count} warning(s)",
      "duplicateWarning": "Possible duplicates in your library",
      "preview": "Preview",
      "rawEditor": "ChordPro",
      "key": "Key",
      "tempo": "Tempo",
      "timeSignature": "Time Signature",
      "steps": {
        "process": "Process the file",
        "extract": "Extract lyrics and chords",
        "metadata": "Identify metadata",
        "verify": "Verify & enrich",
        "draft": "Prepare the draft"
      },
      "cancelReasons": {
        "not_a_song": "This doesn't look like a song sheet.",
        "unreadable": "The image is too blurry or dark to read.",
        "blank": "The page appears to be blank.",
        "wrong_content": "This is text, but not a chord or lyric sheet.",
        "multiple_unclear": "Several songs are mixed together with no clear primary."
      }
    },
    "moveSongTitle": "Move Song \"{title}\"",
    "moveSongToFolder": "Move Song to Folder",
    "chooseDestination": "Choose destination folder for",
    "rootLevel": "Root Level (No folder)",
    "moveSong": "Move Song",
    "invalid": "(Invalid)",
    "batchMoveTitle": "Move {count} Selected Item(s)",
    "chooseDestFolder": "Choose destination folder to move",
    "folderCount": "{count} folder(s)",
    "songCount": "{count} song(s)",
    "and": " and ",
    "moveItems": "Move {count} Item(s)",
    "batchDeleteTitle": "Delete {count} Selected Item(s)",
    "aboutToDelete": "You are about to delete",
    "whatToDo": "What to do with songs inside the selected folders?",
    "preserveSongs": "Preserve songs (Move to Root Level)",
    "preserveSongsDesc": "Deletes only folders and moves their songs to the root without losing data.",
    "deletePermanently": "Permanently delete folders and all their songs",
    "deletePermanentlyDesc": "Destructive action. Deletes folders and all songs contained within them.",
    "safetyConfirmation": "Safety Confirmation",
    "confirmDeleteIntro": "To confirm deletion of",
    "writeNameBelow": ", type the exact name below:",
    "writeToConfirm": "Type \"{name}\" to confirm",
    "deleteItems": "Delete {count} Item(s)",
    "customizeFolder": "Customize Folder",
    "defaultIcon": "Default Icon",
    "restoreDefaults": "Restore defaults",
    "highlightColor": "Highlight Color",
    "iconCount": "Icon ({count})",
    "searchIcons": "Search...",
    "noIconFound": "No icon found for \"{query}\"",
    "saving": "Saving...",
    "thirdPartyProvidersTitle": "Import Chords & 3rd-Party Providers",
    "tabOnline": "Online Link",
    "tabRawText": "Raw Cifra Text",
    "pasteLink": "Paste the direct link to the chord page from a supported provider.",
    "songLink": "Song / Chord Link",
    "pleaseEnterLink": "Please enter a valid chord link.",
    "pleaseEnterValidLink": "Please enter a link from a supported provider ({providers}).",
    "errorGetCifra": "Error retrieving chords: {error}",
    "cifraNotFound": "Chords not found.",
    "unexpectedError": "An unexpected error occurred while importing chords.",
    "importing": "Importing...",
    "importCifra": "Import Chords",
    "confirmKeyword": "DELETE",
    "showChordProOnlyLabel": "Only show ChordPro",
    "showChordProOnlyHint": "Skip saving the song and just generate the ChordPro text to copy",
    "chordProPreviewHint": "Here's the generated ChordPro. Copy it wherever you need.",
    "generateChordPro": "Generate ChordPro",
    "copyChordPro": "Copy ChordPro",
    "copied": "Copied!",
    "copyFailed": "Couldn't copy to clipboard",
    "rawTextDesc": "Paste plain text with chords placed directly over lyrics. It will be converted into ChordPro format.",
    "rawTextLabel": "Cifra Text (Chords & Lyrics)",
    "songTitle": "Song Title",
    "songTitlePlaceholder": "e.g. Salvador Maravilhoso",
    "artist": "Artist",
    "artistPlaceholder": "e.g. Diante do Trono",
    "pleaseEnterText": "Please enter or paste the cifra text.",
    "pleaseEnterSongTitle": "Please enter the song title.",
    "supportedProviders": "Supported Providers",
    "backToEdit": "Back to Edit",
    "songbookImport": {
      "title": "Import SongbookPro backup",
      "description": "Importing “{source}” ({songs} songs).",
      "foldersAlwaysDesc": "Each selected setlist becomes a folder. Each song goes into the folder of its first setlist (e.g. [6, …]).",
      "alsoCollections": "Also create collections",
      "alsoCollectionsDesc": "In addition to folders, create one collection per setlist and add each song to every setlist it belongs to.",
      "setlistsLegend": "Setlists to import",
      "selectAll": "Select all",
      "selectNone": "Clear",
      "songCount": "{count} songs",
      "noSetlists": "No setlists found in this backup.",
      "importAction": "Import {count} songs",
      "importing": "Importing…",
      "progressLabel": "Progress",
      "success": "Imported {count} songs from SongbookPro.",
      "parseError": "Could not read the SongbookPro backup."
    },
    "hosannaExportImport": {
      "exportSuccessToast": "Export downloaded ({songs} song(s))."
    }
  },
  "explorer": {
    "contextMenu": {
      "rootDirectory": "Root Directory",
      "options": "Options",
      "newFolder": "New Folder",
      "newSong": "New Song",
      "uploadFiles": "Upload Files",
      "refreshView": "Refresh View",
      "multiSelect": "Multiple Selection",
      "printSongsCount": "Print {count} song(s)",
      "printFoldersCount": "Print {count} Folders",
      "moveItemsCount": "Move {count} items",
      "deleteItemsCount": "Delete {count} items",
      "deselect": "Clear selection",
      "openFolder": "Open Folder",
      "customizeFolder": "Customize Folder",
      "renameFolder": "Rename Folder",
      "moveFolder": "Move Folder",
      "printFolder": "Print Folder",
      "deleteFolder": "Delete Folder",
      "openEditSong": "Open / Edit Song",
      "moveSong": "Move Song",
      "addToCollection": "Add to Collection",
      "addToCollectionCount": "Add {count} to Collection",
      "printSong": "Print Song",
      "exportSelection": "Export selection",
      "exportItem": "Export (.json)",
      "deleteSong": "Delete Song"
    },
    "modals": {
      "createSongInFolder": "Create New Song in \"{folder}\"",
      "createSongInRoot": "Create New Song at Root",
      "createServiceTitle": "Create Service Plan",
      "createFolderInFolder": "Create Folder inside \"{folder}\"",
      "createFolderInRoot": "Create New Folder at Root",
      "renameFolderTitle": "Rename Folder \"{folder}\"",
      "updateFolderName": "Update Folder Name",
      "moveFolderTitle": "Move Folder \"{folder}\"",
      "selectDestFolder": "Select a new destination folder for",
      "rootTopLevel": "Root Directory (Top Level)",
      "moveFolderBtn": "Move Folder",
      "deleteFolderTitle": "Delete Folder \"{folder}\"",
      "selectDeleteFolderOption": "Select how to handle contents inside this folder:",
      "moveContentsToRoot": "Move Contents to Root (Recommended)",
      "moveContentsToRootDesc": "Keeps the song sheets in the library without folder category.",
      "deleteFolderAndContents": "Delete folder and all contents inside",
      "deleteFolderAndContentsDesc": "Permanently deletes the folder AND all song files and subfolders and their contents.",
      "additionalSecurity": "Additional Security Confirmation",
      "deleteFolderIrreversible": "This action is irreversible. To confirm permanent deletion of the folder and all its songs, type the folder name",
      "writeToConfirm": "Type \"{name}\" to confirm",
      "confirmDelete": "Confirm Deletion",
      "emptyFolderDelete": "Delete folder",
      "emptyFolderDeleteDesc": "The folder is empty and will be deleted",
      "deleteSongTitle": "Delete Song \"{title}\"",
      "deleteSongWarning": "Are you sure you want to permanently delete \"{title}\"? This will also remove it from any scheduled services.",
      "deleteSongBtn": "Delete Song",
      "filterTitle": "Advanced Search Filters",
      "searchScope": "Search scope:",
      "categoryTag": "Category / Tag",
      "clearFilters": "Clear Filters",
      "applyFilters": "Apply Filters"
    }
  },
  "misc": {
    "editorSettings": {
      "title": "Editor Settings",
      "resetTitle": "Reset to defaults",
      "theme": "Theme",
      "fontSize": "Font Size ({size}px)",
      "wordWrap": "Word Wrap",
      "wordWrapDesc": "Wrap text to editor width without horizontal scrolling.",
      "showLineNumbers": "Show Line Numbers",
      "showLineNumbersDesc": "Display line numbering in the left editor margin.",
      "themes": {
        "textmate": "Textmate (light)",
        "github": "GitHub (light)",
        "tomorrow": "Tomorrow (light)",
        "solarized_light": "Solarized Light (light)",
        "monokai": "Monokai (dark)",
        "dracula": "Dracula (dark)",
        "tomorrow_night": "Tomorrow Night (dark)",
        "solarized_dark": "Solarized Dark (dark)"
      }
    },
    "syncStatus": {
      "orgRequiredBanner": "Your session has no active organization. Select your organization to resume syncing.",
      "selectOrganizationBtn": "Select organization"
    },
    "help": {
      "title": "Editor Quick Guide",
      "smartSnippets": "Smart Snippets",
      "tipTitle": "Autofill tip:",
      "tipDesc": "When inserting a snippet, placeholder text is selected. Simply type over it. Press <key>TAB</key> again to jump to the next field!",
      "shortcutsTitle": "Keyboard Shortcuts",
      "shortcutsDesc": "Speed up editing and navigation without taking your hands off the keyboard."
    }
  },
  "analytics": {
    "title": "Analytics",
    "desc": "Usage, setlist, and library health.",
    "tabs": {
      "usage": "Usage",
      "setlist": "Setlist",
      "libraryHealth": "Library Health"
    },
    "usage": {
      "title": "Usage",
      "desc": "Counts for this organization.",
      "usedOf": "{used} of {limit}",
      "trialUntil": "Trial until {date}",
      "planStatus": {
        "active": "Active",
        "trialing": "Trial",
        "none": "No active subscription"
      },
      "resources": {
        "songs": "Songs",
        "members": "Members",
        "services": "Services",
        "events": "Events",
        "collections": "Collections",
        "folders": "Folders",
        "storage": "Local storage"
      },
      "sections": {
        "library": "Library",
        "workspace": "Workspace",
        "services": "Services",
        "agenda": "Agenda & trash"
      },
      "details": {
        "songs": "Songs in library",
        "folders": "Folders",
        "collections": "Collections",
        "uniqueTags": "Unique tags",
        "estimatedData": "Estimated data size",
        "estimatedDataHint": "Approximate size of synced documents on this device",
        "members": "Members",
        "pendingInvites": "Pending invitations",
        "roleCount": "{role}",
        "servicesTotal": "Total services",
        "servicesActive": "Active",
        "servicesArchived": "Archived",
        "eventsTotal": "Total events",
        "eventsUpcoming": "Upcoming",
        "eventsPast": "Past",
        "trash": "Items in trash"
      }
    },
    "setlist": {
      "title": "Setlist",
      "desc": "Play history from your service plans.",
      "statPlayed": "Songs played",
      "statNever": "Never played",
      "statTotalPlays": "Total plays",
      "statServices": "Services analyzed",
      "plays": "{count}×",
      "neverPlayed": "Never played",
      "playedToday": "Played today",
      "playedYesterday": "Played yesterday",
      "daysAgo": "{count}d ago · {date}",
      "upcoming": "{count} upcoming",
      "searchPlaceholder": "Search songs…",
      "allSongs": "All songs",
      "allSongsDesc": "Play count from past services.",
      "noMatch": "No songs match your search.",
      "emptyPlays": "No songs have been used in services yet.",
      "emptyRecent": "No songs played in the last two weeks.",
      "emptyOverdue": "No songs unused for 28+ days.",
      "emptyNever": "Every song has appeared in a service.",
      "sort": {
        "frequency": "Frequency",
        "lastPlayed": "Last played",
        "title": "Title"
      },
      "sections": {
        "mostPlayed": "Most played",
        "mostPlayedDesc": "Songs that appear most often in your setlists.",
        "recent": "Recently played",
        "recentDesc": "Used in a service within the last 14 days.",
        "overdue": "Unused 28+ days",
        "overdueDesc": "Played before, unused for 28+ days.",
        "never": "Never played",
        "neverDesc": "Songs not yet used in a service.",
        "rarely": "Least played",
        "rarelyDesc": "Songs with the fewest plays."
      }
    },
    "libraryHealth": {
      "title": "Library Health",
      "desc": "Song completeness from score criteria.",
      "healthLabel": "Health",
      "statSongs": "Songs",
      "statHealthy": "Complete",
      "statIssues": "With issues",
      "issuesTitle": "Issues by category",
      "issuesDesc": "Open an issue to edit the affected song.",
      "affectedCount": "{count} song(s) affected",
      "allHealthyTitle": "No score issues",
      "allHealthyDesc": "All songs meet score criteria.",
      "autoFix": "Fix",
      "autoFixAll": "Fix all",
      "autoFixableCount": "{count} auto-fixable",
      "autoFixSuccess": "Automatically fixed {count} song(s).",
      "autoFixNone": "Nothing to auto-fix.",
      "autoFixError": "Failed to apply automatic fixes.",
      "criteria": {
        "errors": "ChordPro parse errors",
        "sections": "Missing verse sections",
        "chords": "Missing chords",
        "title": "Missing title",
        "artist": "Missing artist",
        "key": "Missing key",
        "tempo": "Missing tempo",
        "songNumber": "Missing song number",
        "youtube": "Missing YouTube link",
        "duration": "Missing duration"
      }
    }
  }
};
