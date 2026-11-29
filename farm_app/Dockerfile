FROM ubuntu:22.04

# Install system dependencies required for Python and MySQL client libraries
# Set DEBIAN_FRONTEND=noninteractive to prevent interactive prompts during tzdata installation
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && \
	apt-get install -y python3 python3-pip vim mysql-client libmysqlclient-dev pkg-config tzdata && \
	rm -rf /var/lib/apt/lists/*

# Set working directory inside the container where the Django project will live
WORKDIR /app

# Create media directory with proper permissions
RUN mkdir -p /app/media && chmod -R 755 /app/media

# Copy the Django application source code and requirements into the image
# The build context will be set to the repository root, so we copy from there.
COPY farm_app/farm/ ./
COPY farm_app/docker-startup.sh ./
COPY requirements.txt .

# Install Python dependencies from requirements.txt (ensures versions match host)
RUN pip3 install --no-cache-dir -r requirements.txt

# Expose the default Django development server port
EXPOSE 8000

# Copy startup script and make it executable (from farm_appfolder in context root)
COPY farm_app/docker-startup.sh /usr/local/bin/docker-startup.sh
RUN chmod +x /usr/local/bin/docker-startup.sh

# Default command runs the Django development server with custom startup script
CMD ["/usr/local/bin/docker-startup.sh"]
