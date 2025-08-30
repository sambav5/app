#!/usr/bin/env python3
"""
Backend API Testing for Dental Order Management App
Tests authentication flow, OTP verification, and dashboard endpoints
"""

import requests
import json
import time
from typing import Dict, Any, Optional

# Configuration
BASE_URL = "https://dental-case-track.preview.emergentagent.com/api"
TEST_PHONE = "9876543210"
TEST_ROLE = "dentist"

class DentalAPITester:
    def __init__(self):
        self.base_url = BASE_URL
        self.session = requests.Session()
        self.jwt_token = None
        self.user_id = None
        self.test_results = []
        
    def log_test(self, test_name: str, success: bool, message: str, details: Dict = None):
        """Log test results"""
        result = {
            "test": test_name,
            "success": success,
            "message": message,
            "details": details or {}
        }
        self.test_results.append(result)
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status}: {test_name} - {message}")
        if details:
            print(f"   Details: {json.dumps(details, indent=2)}")
        print()

    def test_health_check(self):
        """Test basic health check endpoint"""
        try:
            response = self.session.get(f"{self.base_url}/health")
            if response.status_code == 200:
                data = response.json()
                self.log_test("Health Check", True, "API is healthy", data)
                return True
            else:
                self.log_test("Health Check", False, f"Health check failed with status {response.status_code}")
                return False
        except Exception as e:
            self.log_test("Health Check", False, f"Health check failed with error: {str(e)}")
            return False

    def test_send_otp(self, phone_number: str = TEST_PHONE, role: str = TEST_ROLE):
        """Test OTP send endpoint"""
        try:
            payload = {
                "phone_number": phone_number,
                "role": role
            }
            
            response = self.session.post(
                f"{self.base_url}/auth/send-otp",
                json=payload,
                headers={"Content-Type": "application/json"}
            )
            
            if response.status_code == 200:
                data = response.json()
                # Store OTP for verification test
                self.otp = data.get("otp")  # This is returned for testing purposes
                self.log_test("Send OTP", True, "OTP sent successfully", {
                    "phone_number": phone_number,
                    "role": role,
                    "otp_received": bool(self.otp)
                })
                return True, self.otp
            else:
                error_detail = response.json() if response.content else {"error": "No response content"}
                self.log_test("Send OTP", False, f"Failed with status {response.status_code}", error_detail)
                return False, None
                
        except Exception as e:
            self.log_test("Send OTP", False, f"Exception occurred: {str(e)}")
            return False, None

    def test_send_otp_invalid_phone(self):
        """Test OTP send with invalid phone number"""
        try:
            payload = {
                "phone_number": "123",  # Invalid phone number
                "role": TEST_ROLE
            }
            
            response = self.session.post(
                f"{self.base_url}/auth/send-otp",
                json=payload,
                headers={"Content-Type": "application/json"}
            )
            
            if response.status_code == 400:
                self.log_test("Send OTP - Invalid Phone", True, "Correctly rejected invalid phone number")
                return True
            else:
                self.log_test("Send OTP - Invalid Phone", False, f"Expected 400, got {response.status_code}")
                return False
                
        except Exception as e:
            self.log_test("Send OTP - Invalid Phone", False, f"Exception occurred: {str(e)}")
            return False

    def test_send_otp_invalid_role(self):
        """Test OTP send with invalid role"""
        try:
            payload = {
                "phone_number": TEST_PHONE,
                "role": "invalid_role"
            }
            
            response = self.session.post(
                f"{self.base_url}/auth/send-otp",
                json=payload,
                headers={"Content-Type": "application/json"}
            )
            
            if response.status_code == 400:
                self.log_test("Send OTP - Invalid Role", True, "Correctly rejected invalid role")
                return True
            else:
                self.log_test("Send OTP - Invalid Role", False, f"Expected 400, got {response.status_code}")
                return False
                
        except Exception as e:
            self.log_test("Send OTP - Invalid Role", False, f"Exception occurred: {str(e)}")
            return False

    def test_verify_otp_valid(self, phone_number: str = TEST_PHONE, otp: str = None, role: str = TEST_ROLE):
        """Test OTP verification with valid OTP"""
        if not otp:
            self.log_test("Verify OTP - Valid", False, "No OTP available for verification")
            return False
            
        try:
            payload = {
                "phone_number": phone_number,
                "otp": otp,
                "role": role
            }
            
            response = self.session.post(
                f"{self.base_url}/auth/verify-otp",
                json=payload,
                headers={"Content-Type": "application/json"}
            )
            
            if response.status_code == 200:
                data = response.json()
                self.jwt_token = data.get("token")
                self.user_id = data.get("user_id")
                
                self.log_test("Verify OTP - Valid", True, "OTP verification successful", {
                    "user_id": self.user_id,
                    "role": data.get("role"),
                    "token_received": bool(self.jwt_token)
                })
                return True
            else:
                error_detail = response.json() if response.content else {"error": "No response content"}
                self.log_test("Verify OTP - Valid", False, f"Failed with status {response.status_code}", error_detail)
                return False
                
        except Exception as e:
            self.log_test("Verify OTP - Valid", False, f"Exception occurred: {str(e)}")
            return False

    def test_verify_otp_invalid(self, phone_number: str = TEST_PHONE, role: str = TEST_ROLE):
        """Test OTP verification with invalid OTP"""
        try:
            payload = {
                "phone_number": phone_number,
                "otp": "000000",  # Invalid OTP
                "role": role
            }
            
            response = self.session.post(
                f"{self.base_url}/auth/verify-otp",
                json=payload,
                headers={"Content-Type": "application/json"}
            )
            
            if response.status_code == 400:
                self.log_test("Verify OTP - Invalid", True, "Correctly rejected invalid OTP")
                return True
            else:
                self.log_test("Verify OTP - Invalid", False, f"Expected 400, got {response.status_code}")
                return False
                
        except Exception as e:
            self.log_test("Verify OTP - Invalid", False, f"Exception occurred: {str(e)}")
            return False

    def test_dashboard_with_token(self):
        """Test dashboard endpoint with valid JWT token"""
        if not self.jwt_token:
            self.log_test("Dashboard - With Token", False, "No JWT token available")
            return False
            
        try:
            headers = {
                "Authorization": f"Bearer {self.jwt_token}",
                "Content-Type": "application/json"
            }
            
            response = self.session.get(
                f"{self.base_url}/dentist/dashboard",
                headers=headers
            )
            
            if response.status_code == 200:
                data = response.json()
                self.log_test("Dashboard - With Token", True, "Dashboard data retrieved successfully", data)
                return True
            else:
                error_detail = response.json() if response.content else {"error": "No response content"}
                self.log_test("Dashboard - With Token", False, f"Failed with status {response.status_code}", error_detail)
                return False
                
        except Exception as e:
            self.log_test("Dashboard - With Token", False, f"Exception occurred: {str(e)}")
            return False

    def test_dashboard_without_token(self):
        """Test dashboard endpoint without JWT token"""
        try:
            response = self.session.get(f"{self.base_url}/dentist/dashboard")
            
            if response.status_code == 401:
                self.log_test("Dashboard - Without Token", True, "Correctly rejected request without token")
                return True
            elif response.status_code == 403:
                self.log_test("Dashboard - Without Token", True, "Correctly rejected request without token (403)")
                return True
            else:
                self.log_test("Dashboard - Without Token", False, f"Expected 401/403, got {response.status_code}")
                return False
                
        except Exception as e:
            self.log_test("Dashboard - Without Token", False, f"Exception occurred: {str(e)}")
            return False

    def test_dashboard_with_invalid_token(self):
        """Test dashboard endpoint with invalid JWT token"""
        try:
            headers = {
                "Authorization": "Bearer invalid_token_here",
                "Content-Type": "application/json"
            }
            
            response = self.session.get(
                f"{self.base_url}/dentist/dashboard",
                headers=headers
            )
            
            if response.status_code == 401:
                self.log_test("Dashboard - Invalid Token", True, "Correctly rejected invalid token")
                return True
            else:
                self.log_test("Dashboard - Invalid Token", False, f"Expected 401, got {response.status_code}")
                return False
                
        except Exception as e:
            self.log_test("Dashboard - Invalid Token", False, f"Exception occurred: {str(e)}")
            return False

    def run_complete_test_suite(self):
        """Run the complete test suite"""
        print("=" * 80)
        print("DENTAL ORDER MANAGEMENT API - BACKEND TESTING")
        print("=" * 80)
        print(f"Testing API at: {self.base_url}")
        print(f"Test Phone: {TEST_PHONE}")
        print(f"Test Role: {TEST_ROLE}")
        print("=" * 80)
        print()

        # Test 1: Health Check
        self.test_health_check()
        
        # Test 2: Send OTP with valid data
        success, otp = self.test_send_otp()
        
        # Test 3: Send OTP with invalid phone
        self.test_send_otp_invalid_phone()
        
        # Test 4: Send OTP with invalid role
        self.test_send_otp_invalid_role()
        
        # Test 5: Verify OTP with valid data (if OTP was received)
        if success and otp:
            self.test_verify_otp_valid(otp=otp)
        
        # Test 6: Verify OTP with invalid data
        self.test_verify_otp_invalid()
        
        # Test 7: Dashboard without token
        self.test_dashboard_without_token()
        
        # Test 8: Dashboard with invalid token
        self.test_dashboard_with_invalid_token()
        
        # Test 9: Dashboard with valid token (if we have one)
        if self.jwt_token:
            self.test_dashboard_with_token()

        # Print summary
        self.print_summary()

    def print_summary(self):
        """Print test summary"""
        print("=" * 80)
        print("TEST SUMMARY")
        print("=" * 80)
        
        passed = sum(1 for result in self.test_results if result["success"])
        total = len(self.test_results)
        
        print(f"Total Tests: {total}")
        print(f"Passed: {passed}")
        print(f"Failed: {total - passed}")
        print(f"Success Rate: {(passed/total)*100:.1f}%")
        print()
        
        # Show failed tests
        failed_tests = [result for result in self.test_results if not result["success"]]
        if failed_tests:
            print("FAILED TESTS:")
            for test in failed_tests:
                print(f"❌ {test['test']}: {test['message']}")
        else:
            print("🎉 ALL TESTS PASSED!")
        
        print("=" * 80)

if __name__ == "__main__":
    tester = DentalAPITester()
    tester.run_complete_test_suite()