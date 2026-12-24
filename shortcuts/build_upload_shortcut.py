#!/usr/bin/env python3
"""Build the EXIF Photo Blog upload shortcut as an unsigned .shortcut plist."""

from __future__ import annotations

import plistlib
import sys
import uuid
from pathlib import Path

PLACEHOLDER = "\ufffc"


def uid() -> str:
    return str(uuid.uuid4()).upper()


def token_string(text: str, attachments: dict | None = None) -> dict:
    return {
        "Value": {
            "string": text,
            "attachmentsByRange": attachments or {},
        },
        "WFSerializationType": "WFTextTokenString",
    }


def token_attachment(value: dict) -> dict:
    return {
        "Value": value,
        "WFSerializationType": "WFTextTokenAttachment",
    }


def output_ref(output_uuid: str, output_name: str) -> dict:
    return {
        "OutputUUID": output_uuid,
        "OutputName": output_name,
        "Type": "ActionOutput",
    }


def named_var(name: str) -> dict:
    return {
        "Type": "Variable",
        "VariableName": name,
    }


def extension_input() -> dict:
    return {"Type": "ExtensionInput"}


def interpolate(parts: list) -> dict:
    """Build a token string from literal strings and attachment dicts."""
    chunks: list[str] = []
    attachments: dict[str, dict] = {}
    offset = 0
    for part in parts:
        if isinstance(part, str):
            chunks.append(part)
            offset += len(part.encode("utf-16-le")) // 2
        else:
            chunks.append(PLACEHOLDER)
            attachments[f"{{{offset}, 1}}"] = part
            offset += 1
    return token_string("".join(chunks), attachments)


def dict_field(items: list[tuple]) -> dict:
    serialized = []
    for key, value in items:
        key_token = key if isinstance(key, dict) else token_string(str(key))
        if isinstance(value, dict) and value.get("WFSerializationType"):
            value_token = value
        elif isinstance(value, dict):
            value_token = interpolate([value])
        else:
            value_token = token_string(str(value))
        serialized.append({
            "WFItemType": 0,
            "WFKey": key_token,
            "WFValue": value_token,
        })
    return {
        "Value": {"WFDictionaryFieldValueItems": serialized},
        "WFSerializationType": "WFDictionaryFieldValue",
    }


def if_input(value: dict) -> dict:
    return {
        "Type": "Variable",
        "Variable": token_attachment(value),
    }


def action(identifier: str, **params) -> dict:
    return {
        "WFWorkflowActionIdentifier": identifier,
        "WFWorkflowActionParameters": params,
    }


class ShortcutBuilder:
    def __init__(self) -> None:
        self.actions: list[dict] = []
        self.ids: dict[str, str] = {}

    def add(self, identifier: str, key: str | None = None, **params) -> str:
        action_uuid = params.pop("UUID", uid())
        params["UUID"] = action_uuid
        self.actions.append(action(identifier, **params))
        if key:
            self.ids[key] = action_uuid
        return action_uuid

    def comment(self, text: str) -> None:
        self.add("is.workflow.actions.comment", WFCommentActionText=text)

    def text(self, key: str, value: str, output_name: str = "Text") -> str:
        return self.add(
            "is.workflow.actions.gettext",
            key=key,
            CustomOutputName=output_name,
            WFTextActionText=value,
        )

    def set_var(self, name: str, value: dict) -> None:
        self.add(
            "is.workflow.actions.setvariable",
            WFVariableName=name,
            WFInput=token_attachment(value),
        )

    def get_var(self, key: str, name: str) -> str:
        return self.add(
            "is.workflow.actions.getvariable",
            key=key,
            CustomOutputName=name,
            WFVariable=token_attachment(named_var(name)),
        )

    def replace(self, key: str, source: dict, find: str, replace: str, regex: bool = False) -> str:
        # Replace Text ignores a bare attachment and returns empty text.
        return self.add(
            "is.workflow.actions.text.replace",
            key=key,
            CustomOutputName="Updated Text",
            WFInput=interpolate([source]),
            WFReplaceTextFind=find,
            WFReplaceTextReplace=replace,
            WFReplaceTextRegularExpression=regex,
            WFReplaceTextCaseSensitive=True,
        )

    def change_case(self, key: str, source: dict, case: str = "lowercase") -> str:
        return self.add(
            "is.workflow.actions.text.changecase",
            key=key,
            CustomOutputName="Lowercase Text",
            WFInput=token_attachment(source),
            WFCaseType=case,
        )

    def detect_images(self, key: str, source: dict) -> str:
        return self.add(
            "is.workflow.actions.detect.images",
            key=key,
            CustomOutputName="Images",
            WFInput=token_attachment(source),
        )

    def detect_dictionary(self, key: str, source: dict) -> str:
        return self.add(
            "is.workflow.actions.detect.dictionary",
            key=key,
            CustomOutputName="Dictionary",
            WFInput=token_attachment(source),
        )

    def dict_value(self, key: str, source: dict, dictionary_key: str) -> str:
        return self.add(
            "is.workflow.actions.getvalueforkey",
            key=key,
            CustomOutputName="Dictionary Value",
            WFInput=token_attachment(source),
            WFDictionaryKey=dictionary_key,
        )

    def select_photos(self, key: str) -> str:
        return self.add(
            "is.workflow.actions.selectphoto",
            key=key,
            CustomOutputName="Photos",
            WFSelectMultiplePhotos=True,
        )

    def details_of_images(self, key: str, source: dict, prop: str) -> str:
        return self.add(
            "is.workflow.actions.properties.images",
            key=key,
            CustomOutputName="Image Detail",
            WFInput=token_attachment(source),
            WFContentItemPropertyName=prop,
        )

    def convert_image(self, key: str, source: dict) -> str:
        return self.add(
            "is.workflow.actions.image.convert",
            key=key,
            CustomOutputName="Converted Image",
            WFInput=token_attachment(source),
            WFImageFormat="JPEG",
            WFImageCompressionQuality=1,
            WFImagePreserveMetadata=True,
        )

    def urlencode(self, key: str, source: dict) -> str:
        # URL Encode ignores a bare attachment and returns empty text.
        return self.add(
            "is.workflow.actions.urlencode",
            key=key,
            CustomOutputName="URL Encoded Text",
            WFInput=interpolate([source]),
            WFEncodeMode="Encode",
        )

    def ask(self, key: str, prompt: str, default: str = "") -> str:
        params = {
            "CustomOutputName": "Provided Input",
            "WFAskActionPrompt": prompt,
            "WFInputType": "Text",
        }
        if default:
            params["WFAskActionDefaultAnswer"] = default
        return self.add("is.workflow.actions.ask", key=key, **params)

    def alert(self, title: str, message: str) -> None:
        self.add(
            "is.workflow.actions.alert",
            WFAlertActionTitle=title,
            WFAlertActionMessage=message,
            WFAlertActionCancelButtonShown=False,
        )

    def show_result(self, parts: list) -> None:
        self.add(
            "is.workflow.actions.showresult",
            Text=interpolate(parts),
        )

    def notify(self, title: str, body_parts: list) -> None:
        self.add(
            "is.workflow.actions.notification",
            WFNotificationActionTitle=title,
            WFNotificationActionBody=interpolate(body_parts),
            WFNotificationActionSound=True,
        )

    def stop(self) -> None:
        self.add("is.workflow.actions.exit")

    def download(
        self,
        key: str,
        url_parts: list,
        method: str = "GET",
        headers: list[tuple] | None = None,
        json_body: list[tuple] | None = None,
        form_body: list[tuple] | None = None,
        file_body: dict | None = None,
        output_name: str = "Contents of URL",
    ) -> str:
        params: dict = {
            "CustomOutputName": output_name,
            "WFURL": interpolate(url_parts),
            "WFHTTPMethod": method,
            "ShowHeaders": False,
        }
        if headers:
            params["WFHTTPHeaders"] = dict_field(headers)
            params["ShowHeaders"] = False
        if method != "GET":
            if json_body is not None:
                params["WFHTTPBodyType"] = "JSON"
                params["WFJSONValues"] = dict_field(json_body)
            elif form_body is not None:
                params["WFHTTPBodyType"] = "Form"
                params["WFFormValues"] = dict_field(form_body)
            elif file_body is not None:
                # File bodies ignore a token-string request variable and send 0 bytes.
                params["WFHTTPBodyType"] = "File"
                params["WFRequestVariable"] = token_attachment(file_body)
        return self.add(
            "is.workflow.actions.downloadurl",
            key=key,
            **params,
        )

    def if_start(self, group: str, value: dict, condition: int, **extra) -> None:
        self.add(
            "is.workflow.actions.conditional",
            GroupingIdentifier=group,
            WFControlFlowMode=0,
            WFCondition=condition,
            WFInput=if_input(value),
            **extra,
        )

    def otherwise(self, group: str) -> None:
        self.add(
            "is.workflow.actions.conditional",
            GroupingIdentifier=group,
            WFControlFlowMode=1,
        )

    def endif(self, group: str) -> None:
        self.add(
            "is.workflow.actions.conditional",
            GroupingIdentifier=group,
            WFControlFlowMode=2,
        )

    def repeat_each(self, group: str, source: dict) -> None:
        self.add(
            "is.workflow.actions.repeat.each",
            GroupingIdentifier=group,
            WFControlFlowMode=0,
            WFInput=token_attachment(source),
        )

    def repeat_end(self, group: str, key: str) -> str:
        return self.add(
            "is.workflow.actions.repeat.each",
            key=key,
            GroupingIdentifier=group,
            WFControlFlowMode=2,
        )

    def menu_start(self, group: str, prompt: str, items: list[str]) -> None:
        self.add(
            "is.workflow.actions.choosefrommenu",
            GroupingIdentifier=group,
            WFControlFlowMode=0,
            WFMenuPrompt=prompt,
            WFMenuItems=items,
        )

    def menu_item(self, group: str, title: str) -> None:
        self.add(
            "is.workflow.actions.choosefrommenu",
            GroupingIdentifier=group,
            WFControlFlowMode=1,
            WFMenuItemTitle=title,
        )

    def menu_end(self, group: str) -> None:
        self.add(
            "is.workflow.actions.choosefrommenu",
            GroupingIdentifier=group,
            WFControlFlowMode=2,
        )


def build() -> dict:
    b = ShortcutBuilder()

    b.comment(
        "Upload photos to a self-hosted EXIF Photo Blog.\n"
        "• Fill in the three Text actions below, or answer the import questions.\n"
        "• Share photos to this shortcut, or run it and pick photos from the library.\n"
        "• Every photo is converted to JPEG with metadata preserved.\n"
        "• That covers iPhone HEIC as well as JPEG, PNG, TIFF, and other image types.\n"
        "• Optional title and comma-separated tags are sent with each upload.\n"
        "• Sign-in uses the same admin email and password as /admin."
    )

    b.comment("Site URL, for example https://mahir.photos. A missing https:// is added automatically.")
    b.text("site", "https://mahir.photos", "Site URL")
    b.comment(
        "Admin email from ADMIN_EMAIL.\n"
        "• Must match exactly, including capital letters.\n"
        "• iPhone keyboards often capitalize the first letter."
    )
    b.text("email", "", "Admin Email")
    b.comment("Admin password from ADMIN_PASSWORD.")
    b.text("password", "", "Admin Password")

    b.comment(
        "Normalize the site URL.\n"
        "• Strip a trailing slash.\n"
        "• Prepend https:// when the scheme is missing."
    )
    stripped = b.replace(
        "stripped",
        output_ref(b.ids["site"], "Site URL"),
        "/$",
        "",
        regex=True,
    )
    group_scheme = uid()
    b.if_start(
        group_scheme,
        output_ref(stripped, "Updated Text"),
        99,
        WFConditionalActionString="://",
    )
    b.set_var("SiteURL", output_ref(stripped, "Updated Text"))
    b.otherwise(group_scheme)
    prefixed = b.add(
        "is.workflow.actions.gettext",
        key="prefixed",
        CustomOutputName="Site URL With Scheme",
        WFTextActionText=interpolate([
            "https://",
            output_ref(stripped, "Updated Text"),
        ]),
    )
    b.set_var("SiteURL", output_ref(prefixed, "Site URL With Scheme"))
    b.endif(group_scheme)

    b.set_var("AdminEmail", output_ref(b.ids["email"], "Admin Email"))
    b.set_var("AdminPassword", output_ref(b.ids["password"], "Admin Password"))
    site_var = b.get_var("site_var", "SiteURL")

    group_site = uid()
    b.if_start(
        group_site,
        output_ref(site_var, "SiteURL"),
        999,
        WFConditionalActionString=".",
    )
    b.alert(
        "Site URL missing",
        "Set the photo blog URL to https://mahir.photos, then run the shortcut again.",
    )
    b.stop()
    b.endif(group_site)

    group_creds = uid()
    b.comment(
        "Stop if login details are still blank.\n"
        "• Admin Email comes from the saved Text action.\n"
        "• Admin Password comes from the saved Text action."
    )
    b.if_start(
        group_creds,
        output_ref(b.ids["email"], "Admin Email"),
        101,
    )
    b.alert("Missing login", "Add the admin email in this shortcut, then run it again.")
    b.stop()
    b.endif(group_creds)

    group_pass = uid()
    b.if_start(
        group_pass,
        output_ref(b.ids["password"], "Admin Password"),
        101,
    )
    b.alert("Missing login", "Add the admin password in this shortcut, then run it again.")
    b.stop()
    b.endif(group_pass)

    b.comment(
        "Use photos shared into the shortcut when present.\n"
        "• Check Shortcut Input first so a run with no share-sheet photos still continues.\n"
        "• Detect Images pulls photos out of a shared file or library item.\n"
        "• If the share payload is already a photo, keep Shortcut Input itself.\n"
        "• Otherwise, pick photos from the library."
    )
    group_input = uid()
    b.if_start(group_input, extension_input(), 100)
    images = b.detect_images("input_images", extension_input())
    group_shared = uid()
    b.if_start(group_shared, output_ref(images, "Images"), 100)
    b.set_var("Photos", output_ref(images, "Images"))
    b.otherwise(group_shared)
    b.set_var("Photos", extension_input())
    b.endif(group_shared)
    b.otherwise(group_input)
    picked = b.select_photos("picked")
    b.set_var("Photos", output_ref(picked, "Photos"))
    b.endif(group_input)

    photos_var = b.get_var("photos_var", "Photos")
    group_photos = uid()
    b.if_start(group_photos, output_ref(photos_var, "Photos"), 101)
    b.alert("No photos", "Share or select at least one photo, then run the shortcut again.")
    b.stop()
    b.endif(group_photos)

    b.comment("Choose how the new photos appear on the site.")
    vis_group = uid()
    b.menu_start(vis_group, "Photo visibility", [
        "Private",
        "Public",
        "Hide from feeds",
    ])
    b.menu_item(vis_group, "Private")
    vis_private = b.add(
        "is.workflow.actions.gettext",
        key="vis_private",
        CustomOutputName="Visibility",
        WFTextActionText="private",
    )
    b.set_var("Visibility", output_ref(vis_private, "Visibility"))
    b.menu_item(vis_group, "Public")
    vis_public = b.add(
        "is.workflow.actions.gettext",
        key="vis_public",
        CustomOutputName="Visibility",
        WFTextActionText="default",
    )
    b.set_var("Visibility", output_ref(vis_public, "Visibility"))
    b.menu_item(vis_group, "Hide from feeds")
    vis_exclude = b.add(
        "is.workflow.actions.gettext",
        key="vis_exclude",
        CustomOutputName="Visibility",
        WFTextActionText="exclude",
    )
    b.set_var("Visibility", output_ref(vis_exclude, "Visibility"))
    b.menu_end(vis_group)

    b.comment(
        "Optional title and tags.\n"
        "• Leave title blank so the site can use EXIF or AI text.\n"
        "• Enter tags as a comma-separated list, for example street, night.\n"
        "• The same title and tags apply to every photo in this run."
    )
    title_uuid = b.ask("title", "Optional photo title", "")
    b.set_var("PhotoTitle", output_ref(title_uuid, "Provided Input"))
    tags_uuid = b.ask("tags", "Optional tags, comma-separated", "")
    b.set_var("PhotoTags", output_ref(tags_uuid, "Provided Input"))

    b.comment(
        "Sign in with Auth.js.\n"
        "• GET /api/auth/csrf stores the CSRF cookie for this run.\n"
        "• POST /api/auth/callback/credentials with email and password.\n"
        "• GET /api/auth/session confirms the admin session."
    )
    csrf_req = b.download(
        "csrf_req",
        [output_ref(site_var, "SiteURL"), "/api/auth/csrf"],
        output_name="CSRF Response",
    )
    csrf_dict = b.detect_dictionary("csrf_dict", output_ref(csrf_req, "CSRF Response"))
    csrf_token = b.dict_value(
        "csrf_token",
        output_ref(csrf_dict, "Dictionary"),
        "csrfToken",
    )
    b.set_var("CsrfToken", output_ref(csrf_token, "Dictionary Value"))
    csrf_var = b.get_var("csrf_var", "CsrfToken")

    b.download(
        "login_req",
        [output_ref(site_var, "SiteURL"), "/api/auth/callback/credentials"],
        method="POST",
        form_body=[
            ("csrfToken", output_ref(csrf_var, "CsrfToken")),
            ("email", output_ref(b.ids["email"], "Admin Email")),
            ("password", output_ref(b.ids["password"], "Admin Password")),
            ("json", "true"),
        ],
        output_name="Sign In Response",
    )

    session_req = b.download(
        "session_req",
        [output_ref(site_var, "SiteURL"), "/api/auth/session"],
        output_name="Session Response",
    )
    session_dict = b.detect_dictionary(
        "session_dict",
        output_ref(session_req, "Session Response"),
    )
    session_email = b.dict_value(
        "session_email",
        output_ref(session_dict, "Dictionary"),
        "user.email",
    )
    group_session = uid()
    b.if_start(group_session, output_ref(session_email, "Dictionary Value"), 101)
    b.alert(
        "Sign-in failed",
        "Use the exact admin email, including capital letters. "
        "iPhone keyboards often capitalize the first letter. "
        "Also check the site URL and admin password. "
        "The site rate-limits sign-in to 5 attempts per minute.",
    )
    b.stop()
    b.endif(group_session)

    b.comment(
        "Upload each photo.\n"
        "• Repeat Item is the current photo.\n"
        "• Convert Image to JPEG so HEIC, PNG, JPEG, and other photo formats all upload.\n"
        "• POST /api/import/presign, PUT the bytes to storage, then POST /api/import/add."
    )
    loop_group = uid()
    b.repeat_each(loop_group, output_ref(photos_var, "Photos"))

    converted = b.convert_image("converted", named_var("Repeat Item"))
    b.set_var("UploadFile", output_ref(converted, "Converted Image"))

    file_var = b.get_var("file_var", "UploadFile")
    vis_var = b.get_var("vis_var", "Visibility")
    title_var = b.get_var("title_var", "PhotoTitle")
    tags_var = b.get_var("tags_var", "PhotoTags")

    presign_req = b.download(
        "presign_req",
        [output_ref(site_var, "SiteURL"), "/api/import/presign"],
        method="POST",
        headers=[("Content-Type", "application/json")],
        json_body=[
            ("extension", "jpg"),
        ],
        output_name="Presign Response",
    )
    presign_dict = b.detect_dictionary(
        "presign_dict",
        output_ref(presign_req, "Presign Response"),
    )
    upload_url = b.dict_value(
        "upload_url",
        output_ref(presign_dict, "Dictionary"),
        "uploadUrl",
    )
    content_type = b.dict_value(
        "content_type",
        output_ref(presign_dict, "Dictionary"),
        "contentType",
    )
    put_url = b.dict_value(
        "put_url",
        output_ref(presign_dict, "Dictionary"),
        "putUrl",
    )
    handle_url = b.dict_value(
        "handle_url",
        output_ref(presign_dict, "Dictionary"),
        "handleUploadUrl",
    )
    pathname = b.dict_value(
        "pathname",
        output_ref(presign_dict, "Dictionary"),
        "pathname",
    )
    b.set_var("UploadUrl", output_ref(upload_url, "Dictionary Value"))
    b.set_var("ContentType", output_ref(content_type, "Dictionary Value"))
    b.set_var("PutUrl", output_ref(put_url, "Dictionary Value"))
    b.set_var("HandleUploadUrl", output_ref(handle_url, "Dictionary Value"))
    b.set_var("Pathname", output_ref(pathname, "Dictionary Value"))

    handle_var = b.get_var("handle_var", "HandleUploadUrl")
    group_storage = uid()
    b.if_start(group_storage, output_ref(handle_var, "HandleUploadUrl"), 100)
    b.comment(
        "Vercel Blob path.\n"
        "• Ask /api/storage/vercel-blob for a client token.\n"
        "• PUT the file to Vercel Blob with that token."
    )
    pathname_var = b.get_var("pathname_var", "Pathname")
    token_body = b.add(
        "is.workflow.actions.gettext",
        key="token_body",
        CustomOutputName="Client Token Request",
        WFTextActionText=interpolate([
            '{"type":"blob.generate-client-token","payload":{"pathname":"',
            output_ref(pathname_var, "Pathname"),
            '","clientPayload":null,"multipart":false}}',
        ]),
    )
    token_req = b.download(
        "token_req",
        [output_ref(site_var, "SiteURL"), output_ref(handle_var, "HandleUploadUrl")],
        method="POST",
        headers=[("Content-Type", "application/json")],
        file_body=output_ref(token_body, "Client Token Request"),
        output_name="Client Token Response",
    )
    token_dict = b.detect_dictionary(
        "token_dict",
        output_ref(token_req, "Client Token Response"),
    )
    client_token = b.dict_value(
        "client_token",
        output_ref(token_dict, "Dictionary"),
        "clientToken",
    )
    encoded_path = b.urlencode(
        "encoded_path",
        output_ref(pathname_var, "Pathname"),
    )
    content_var = b.get_var("content_var_blob", "ContentType")
    blob_put = b.download(
        "blob_put",
        [
            "https://vercel.com/api/blob/?pathname=",
            output_ref(encoded_path, "URL Encoded Text"),
        ],
        method="PUT",
        headers=[
            ("authorization", interpolate([
                "Bearer ",
                output_ref(client_token, "Dictionary Value"),
            ])),
            ("x-api-version", "13"),
            ("x-vercel-blob-access", "public"),
            ("x-content-type", output_ref(content_var, "ContentType")),
        ],
        file_body=output_ref(file_var, "UploadFile"),
        output_name="Blob Upload Response",
    )
    blob_dict = b.detect_dictionary(
        "blob_dict",
        output_ref(blob_put, "Blob Upload Response"),
    )
    blob_url = b.dict_value(
        "blob_url",
        output_ref(blob_dict, "Dictionary"),
        "url",
    )
    b.set_var("UploadUrl", output_ref(blob_url, "Dictionary Value"))
    b.otherwise(group_storage)
    b.comment(
        "S3, Cloudflare R2, or MinIO path.\n"
        "• PUT the file to the presigned URL.\n"
        "• Keep the public uploadUrl for /api/import/add."
    )
    put_var = b.get_var("put_var", "PutUrl")
    content_var_s3 = b.get_var("content_var_s3", "ContentType")
    b.download(
        "s3_put",
        [output_ref(put_var, "PutUrl")],
        method="PUT",
        headers=[
            ("Content-Type", output_ref(content_var_s3, "ContentType")),
        ],
        file_body=output_ref(file_var, "UploadFile"),
        output_name="Storage Upload Response",
    )
    b.endif(group_storage)

    final_upload_url = b.get_var("final_upload_url", "UploadUrl")
    add_req = b.download(
        "add_req",
        [output_ref(site_var, "SiteURL"), "/api/import/add"],
        method="POST",
        headers=[("Content-Type", "application/json")],
        json_body=[
            ("uploadUrl", output_ref(final_upload_url, "UploadUrl")),
            ("title", output_ref(title_var, "PhotoTitle")),
            ("tags", output_ref(tags_var, "PhotoTags")),
            ("visibility", output_ref(vis_var, "Visibility")),
        ],
        output_name="Add Photo Response",
    )
    add_dict = b.detect_dictionary("add_dict", output_ref(add_req, "Add Photo Response"))
    photo_id = b.dict_value(
        "photo_id",
        output_ref(add_dict, "Dictionary"),
        "id",
    )
    group_added = uid()
    b.if_start(group_added, output_ref(photo_id, "Dictionary Value"), 101)
    b.show_result([
        "Upload failed:\n",
        output_ref(add_req, "Add Photo Response"),
    ])
    b.alert(
        "Upload failed",
        "The site did not add the photo. The response is shown above.",
    )
    b.stop()
    b.endif(group_added)
    b.add(
        "is.workflow.actions.gettext",
        CustomOutputName="Upload Result",
        WFTextActionText=interpolate([
            output_ref(site_var, "SiteURL"),
            "/p/",
            output_ref(photo_id, "Dictionary Value"),
        ]),
    )
    results_uuid = b.repeat_end(loop_group, "results")

    b.notify("Photo blog upload", ["Uploaded photos to ", named_var("SiteURL")])
    b.show_result([
        "Uploaded:\n",
        output_ref(results_uuid, "Repeat Results"),
    ])

    import_questions = [
        {
            "ActionIndex": index_of_text(b.actions, b.ids["site"]),
            "Category": "Parameter",
            "ParameterKey": "WFTextActionText",
            "Text": "Photo blog URL, for example https://mahir.photos",
            "DefaultValue": "https://mahir.photos",
        },
        {
            "ActionIndex": index_of_text(b.actions, b.ids["email"]),
            "Category": "Parameter",
            "ParameterKey": "WFTextActionText",
            "Text": "Admin email (ADMIN_EMAIL, exact capital letters)",
            "DefaultValue": "",
        },
        {
            "ActionIndex": index_of_text(b.actions, b.ids["password"]),
            "Category": "Parameter",
            "ParameterKey": "WFTextActionText",
            "Text": "Admin password (ADMIN_PASSWORD)",
            "DefaultValue": "",
        },
    ]

    return {
        "WFWorkflowName": "Upload to Photo Blog",
        "WFWorkflowActions": b.actions,
        "WFWorkflowImportQuestions": import_questions,
        "WFWorkflowIcon": {
            "WFWorkflowIconGlyphNumber": 59511,
            "WFWorkflowIconStartColor": 463140863,
        },
        "WFWorkflowClientVersion": "2607.0.3",
        "WFWorkflowMinimumClientVersion": 900,
        "WFWorkflowMinimumClientVersionString": "900",
        "WFWorkflowHasShortcutInputVariables": True,
        "WFWorkflowInputContentItemClasses": [
            "WFImageContentItem",
            "WFGenericFileContentItem",
            "WFPhotoMediaContentItem",
        ],
        "WFWorkflowOutputContentItemClasses": ["WFStringContentItem"],
        "WFWorkflowHasOutputFallback": False,
        "WFWorkflowTypes": ["ActionExtension", "NCWidget"],
        "WFQuickActionSurfaces": [],
    }


def index_of_text(actions: list[dict], action_uuid: str) -> int:
    for index, item in enumerate(actions):
        if item["WFWorkflowActionParameters"].get("UUID") == action_uuid:
            return index
    raise KeyError(action_uuid)


def main() -> None:
    out = Path(sys.argv[1] if len(sys.argv) > 1 else "Upload to Photo Blog.shortcut")
    workflow = build()
    with out.open("wb") as handle:
        plistlib.dump(workflow, handle, fmt=plistlib.FMT_BINARY)
    print(out)


if __name__ == "__main__":
    main()
