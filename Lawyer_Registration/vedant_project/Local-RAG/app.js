const chatContainer = document.getElementById('chatContainer');
const messageInput = document.getElementById('messageInput');
const sendButton = document.getElementById('sendButton');

// Auto-resize textarea
messageInput.addEventListener('input', function() {
    this.style.height = 'auto';
    this.style.height = Math.min(this.scrollHeight, 120) + 'px';
});

// Handle Enter key (Shift+Enter for new line)
messageInput.addEventListener('keydown', function(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
});

function addMessage(content, type, sources = []) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${type}`;
    
    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';
    
    if (type === 'user') {
        contentDiv.textContent = content;
    } else {
        // Format assistant response with paragraphs
        const paragraphs = content.split('\n').filter(p => p.trim());
        paragraphs.forEach((para, idx) => {
            const p = document.createElement('p');
            p.textContent = para.trim();
            contentDiv.appendChild(p);
        });
        
        // Add sources if available
        if (sources && sources.length > 0) {
            const sourcesDiv = document.createElement('div');
            sourcesDiv.className = 'sources';
            
            const sourcesTitle = document.createElement('div');
            sourcesTitle.className = 'sources-title';
            sourcesTitle.textContent = 'Sources';
            sourcesDiv.appendChild(sourcesTitle);
            
            sources.forEach(source => {
                const sourceItem = document.createElement('span');
                sourceItem.className = 'source-item';
                sourceItem.innerHTML = `<span class="act-name">${source.act_name}</span> <span style="color: #999;">(Source ${source.source_number})</span>`;
                sourcesDiv.appendChild(sourceItem);
            });
            
            contentDiv.appendChild(sourcesDiv);
        }
    }
    
    messageDiv.appendChild(contentDiv);
    
    // Remove welcome message if exists
    const welcomeMsg = chatContainer.querySelector('.welcome-message');
    if (welcomeMsg) {
        welcomeMsg.remove();
    }
    
    chatContainer.appendChild(messageDiv);
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

function addTypingIndicator() {
    const typingDiv = document.createElement('div');
    typingDiv.className = 'message assistant';
    typingDiv.id = 'typingIndicator';
    
    const typingContent = document.createElement('div');
    typingContent.className = 'typing-indicator';
    typingContent.innerHTML = '<span></span><span></span><span></span>';
    
    typingDiv.appendChild(typingContent);
    chatContainer.appendChild(typingDiv);
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

function removeTypingIndicator() {
    const indicator = document.getElementById('typingIndicator');
    if (indicator) {
        indicator.remove();
    }
}

function addError(message) {
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.textContent = message;
    
    removeTypingIndicator();
    
    // Remove welcome message if exists
    const welcomeMsg = chatContainer.querySelector('.welcome-message');
    if (welcomeMsg) {
        welcomeMsg.remove();
    }
    
    chatContainer.appendChild(errorDiv);
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

async function sendMessage() {
    const message = messageInput.value.trim();
    
    if (!message) {
        return;
    }
    
    // Add user message
    addMessage(message, 'user');
    
    // Clear input
    messageInput.value = '';
    messageInput.style.height = 'auto';
    
    // Disable input
    messageInput.disabled = true;
    sendButton.disabled = true;
    
    // Add typing indicator
    addTypingIndicator();
    
    try {
        const response = await fetch('http://127.0.0.1:5000/api/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ message: message })
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        // Handle streaming response
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let fullResponse = '';
        let sources = [];
        
        removeTypingIndicator();
        const assistantMessageDiv = document.createElement('div');
        assistantMessageDiv.className = 'message assistant';
        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';
        assistantMessageDiv.appendChild(contentDiv);
        
        // Remove welcome message if exists
        const welcomeMsg = chatContainer.querySelector('.welcome-message');
        if (welcomeMsg) {
            welcomeMsg.remove();
        }
        
        chatContainer.appendChild(assistantMessageDiv);
        
        while (true) {
            const { done, value } = await reader.read();
            
            if (done) break;
            
            const chunk = decoder.decode(value);
            const lines = chunk.split('\n');
            
            for (const line of lines) {
                if (line.startsWith('data: ')) {
                    try {
                        const data = JSON.parse(line.slice(6));
                        
                        if (data.type === 'token') {
                            fullResponse += data.content;
                            // Update display
                            const paragraphs = fullResponse.split('\n').filter(p => p.trim());
                            contentDiv.innerHTML = '';
                            paragraphs.forEach(para => {
                                const p = document.createElement('p');
                                p.textContent = para.trim();
                                contentDiv.appendChild(p);
                            });
                            chatContainer.scrollTop = chatContainer.scrollHeight;
                        } else if (data.type === 'sources') {
                            sources = data.sources || [];
                            if (sources.length > 0) {
                                const sourcesDiv = document.createElement('div');
                                sourcesDiv.className = 'sources';
                                
                                const sourcesTitle = document.createElement('div');
                                sourcesTitle.className = 'sources-title';
                                sourcesTitle.textContent = 'Sources';
                                sourcesDiv.appendChild(sourcesTitle);
                                
                                sources.forEach(source => {
                                    const sourceItem = document.createElement('span');
                                    sourceItem.className = 'source-item';
                                    sourceItem.innerHTML = `<span class="act-name">${source.act_name}</span> <span style="color: #999;">(Source ${source.source_number})</span>`;
                                    sourcesDiv.appendChild(sourceItem);
                                });
                                
                                contentDiv.appendChild(sourcesDiv);
                            }
                        } else if (data.type === 'error') {
                            addError(data.content);
                            return;
                        }
                    } catch (e) {
                        // Skip invalid JSON
                    }
                }
            }
        }
        
        chatContainer.scrollTop = chatContainer.scrollHeight;
        
    } catch (error) {
        console.error('Error:', error);
        removeTypingIndicator();
        addError('Failed to get response. Please ensure the API server is running.');
    } finally {
        // Re-enable input
        messageInput.disabled = false;
        sendButton.disabled = false;
        messageInput.focus();
    }
}

// Click handler
sendButton.addEventListener('click', sendMessage);


