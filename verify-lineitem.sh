#!/bin/bash
# Script to verify the line item form is deployed in production

echo "=== Line Item Form Deployment Verification ==="
echo ""

# Check if production URL is accessible
echo "1. Checking if production frontend is accessible..."
curl -s -o /dev/null -w "HTTP Status: %{http_code}\n" http://172.17.0.1:8300/ 2>/dev/null || echo "Cannot reach production (is it running?)"
echo ""

# Check if the build contains line item code
echo "2. Checking if built JS contains line item code..."
cd react-frontend
if grep -q "LineItem" build/static/js/main.*.js 2>/dev/null; then
    echo "YES - LineItem code found in build"
    grep -o "LineItem" build/static/js/main.*.js | head -1 | xargs echo "  LineItem occurrences:"
else
    echo "NO - LineItem code NOT found in build"
fi
cd ..
echo ""

# Display recent commits that affect the form
echo "3. Recent commits affecting SimpleTransactionForm.js:"
cd react-frontend
git log --oneline -10 -- ../src/components/SimpleTransactionForm.js 2>/dev/null || echo "Not a git repo or file not tracked"
cd ..
echo ""

echo "=== Verification Complete ==="
echo ""
echo "If the build has LineItem but production doesn't show it:"
echo "  1. Check browser cache (Ctrl+Shift+R to force reload)"
echo "  2. Check that production docker compose is using latest images"
echo "  3. Verify workflow ran successfully on GitHub Actions"
